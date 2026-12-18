import { CombinedIngredient, MealPrepItem } from '@/types';
import {
  CatalogEntry,
  findCatalogEntry,
  purchaseNameLabel,
  purchaseUnitLabel,
  roundForPurchase,
  toPurchaseUnits,
} from './catalog';

export function combineKey(name: string, unit: string): string {
  return `${name.toLowerCase().trim()}|${unit.toLowerCase().trim()}`;
}

const UNICODE_FRACTIONS: Record<string, string> = {
  '¼': '1/4', '½': '1/2', '¾': '3/4',
  '⅓': '1/3', '⅔': '2/3',
  '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8',
};

function normalizeFractions(input: string): string {
  return input.replace(/(\d)?\s*([¼½¾⅓⅔⅛⅜⅝⅞])/g, (_m, whole, frac) =>
    `${whole ? `${whole} ` : ''}${UNICODE_FRACTIONS[frac]}`
  );
}

/** Stable key for pantry overrides. Catalog items key by id, others by name|unit. */
export function overrideKey(c: { catalogId?: string; name: string; unit: string }): string {
  return c.catalogId ? `catalog:${c.catalogId}` : combineKey(c.name, c.unit);
}

/**
 * Parse "2-3", "2 to 3", "1 - 1 1/2" into a low/high pair. "1-1/2" is a
 * mixed number (1½), not a range, and is not returned here.
 */
export function parseRange(quantity: string): { lo: number; hi: number } | null {
  const q = normalizeFractions(quantity.trim());
  if (/^\d+\s*-\s*\d+\/\d+$/.test(q) && !/\s-\s/.test(q)) return null;
  const m = /^(.+?)\s*[-–—]\s*(.+)$/.exec(q) ?? /^(.+?)\s+to\s+(.+)$/i.exec(q);
  if (!m) return null;
  const lo = parseQuantity(m[1]);
  const hi = parseQuantity(m[2]);
  if (lo > 0 && hi >= lo) return { lo, hi };
  return null;
}

export function parseQuantity(quantity: string): number {
  if (!quantity || quantity.trim() === '') return 0;

  let trimmed = normalizeFractions(quantity.trim());

  // "1-1/2" means one and a half.
  const hyphenMixed = /^(\d+)-(\d+\/\d+)$/.exec(trimmed);
  if (hyphenMixed) trimmed = `${hyphenMixed[1]} ${hyphenMixed[2]}`;

  // Ranges: use the high end, so a shopping list never under-buys.
  const range = parseRange(trimmed);
  if (range) return range.hi;

  const direct = parseFloat(trimmed);
  if (!isNaN(direct) && !trimmed.includes('/')) {
    return direct;
  }

  if (trimmed.includes('/')) {
    const parts = trimmed.split(' ');
    let total = 0;

    parts.forEach((part) => {
      if (part.includes('/')) {
        const [num, denom] = part.split('/').map((n) => parseFloat(n.trim()));
        if (!isNaN(num) && !isNaN(denom) && denom !== 0) {
          total += num / denom;
        }
      } else {
        const num = parseFloat(part);
        if (!isNaN(num)) {
          total += num;
        }
      }
    });

    return total;
  }

  return direct || 0;
}

const FRACTIONS: [number, string][] = [
  [1 / 8, '⅛'], [1 / 6, '⅙'], [1 / 4, '¼'], [1 / 3, '⅓'], [3 / 8, '⅜'],
  [1 / 2, '½'], [5 / 8, '⅝'], [2 / 3, '⅔'], [3 / 4, '¾'], [5 / 6, '⅚'], [7 / 8, '⅞'],
];

export function formatQuantity(quantity: number): string {
  if (!(quantity > 0)) return '';

  let whole = Math.floor(quantity);
  const frac = quantity - whole;

  // Snap values within ~0.03 of a whole number (1.98 -> 2).
  if (frac > 0.97) whole += 1;
  else if (frac >= 0.03) {
    let best: [number, string] | null = null;
    for (const f of FRACTIONS) {
      if (Math.abs(frac - f[0]) <= 0.02 && (!best || Math.abs(frac - f[0]) < Math.abs(frac - best[0]))) {
        best = f;
      }
    }
    if (best) return whole > 0 ? `${whole} ${best[1]}` : best[1];
    const decimal = (Math.round(quantity * 100) / 100).toFixed(2).replace(/\.?0+$/, '');
    return decimal === '' || decimal === '0' ? '⅛' : decimal;
  } else if (whole === 0) {
    return '⅛'; // never display "0" for a positive amount
  }
  return String(whole);
}

function describeUsage(quantity: number, unit: string, name: string): string {
  return [formatQuantity(quantity), unit, name].filter(Boolean).join(' ');
}

/**
 * Combine ingredients across recipes into a shopping list.
 *
 * Recipe quantities are never modified. For ingredients the catalog knows
 * (onion, garlic, ...), usage is converted to the unit you buy in, summed
 * across all recipes, and rounded up ONCE at the end: ½ + 1 + ¼ onion is
 * 1.75, so the list says "2 onions". Everything else falls back to summing
 * by name and unit as written.
 */
export function combineIngredients(items: MealPrepItem[]): CombinedIngredient[] {
  const map = new Map<string, CombinedIngredient>();
  const entries = new Map<string, CatalogEntry>();

  items.forEach((item) => {
    const servingsMultiplier = item.servings / item.recipe.servings;

    item.recipe.ingredients.forEach((ingredient) => {
      const scaledQuantity = parseQuantity(ingredient.quantity) * servingsMultiplier;
      const isStaple = ingredient.isPantryStaple ?? false;
      const usage = describeUsage(scaledQuantity, ingredient.unit, ingredient.name);

      const entry = findCatalogEntry(ingredient.name);
      // Blank / "to taste" quantities fold into the catalog row (adding 0) so
      // they don't split into a separate row; unconvertible units stay as written.
      const purchaseAmount = entry
        ? scaledQuantity > 0
          ? toPurchaseUnits(entry, scaledQuantity, ingredient.unit, ingredient.name)
          : 0
        : null;
      const useCatalog = entry !== null && purchaseAmount !== null;

      const key = useCatalog
        ? `catalog:${entry.id}`
        : combineKey(ingredient.name, ingredient.unit);
      const amount = useCatalog ? purchaseAmount : scaledQuantity;
      const source = {
        recipeId: item.recipeId,
        recipeName: item.recipe.name,
        quantity: scaledQuantity,
        servingsMultiplier,
        usage,
      };

      const existing = map.get(key);
      if (existing) {
        existing.totalQuantity += amount;
        existing.isPantryStaple = existing.isPantryStaple && isStaple;
        existing.originalQuantities.push(source);
      } else {
        if (useCatalog) entries.set(key, entry);
        map.set(key, {
          name: useCatalog ? entry.name : ingredient.name,
          unit: useCatalog ? entry.purchaseUnit : ingredient.unit,
          totalQuantity: amount,
          isPantryStaple: isStaple,
          catalogId: useCatalog ? entry.id : undefined,
          originalQuantities: [source],
        });
      }
    });
  });

  // Round once, after every recipe has contributed.
  entries.forEach((entry, key) => {
    const combined = map.get(key);
    if (!combined) return;
    combined.exactQuantity = combined.totalQuantity;
    // Nothing quantified anywhere (e.g. only "onion, to taste"): leave blank.
    if (combined.totalQuantity > 0) {
      combined.totalQuantity = roundForPurchase(entry, combined.totalQuantity);
    }
    combined.displayName = purchaseNameLabel(entry, combined.totalQuantity);
    combined.displayUnit = purchaseUnitLabel(entry, combined.totalQuantity);
  });

  return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
}

const STAPLE_WHITELIST = new Set([
  'salt',
  'pepper',
  'black pepper',
  'white pepper',
  'olive oil',
  'oil',
  'vegetable oil',
  'canola oil',
  'flour',
  'all-purpose flour',
  'sugar',
  'brown sugar',
  'garlic powder',
  'onion powder',
  'butter',
  'water',
  'baking soda',
  'baking powder',
]);

export function isLikelyStaple(ingredientName: string): boolean {
  return STAPLE_WHITELIST.has(ingredientName.toLowerCase().trim());
}
