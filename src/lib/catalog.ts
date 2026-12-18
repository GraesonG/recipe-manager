// Ingredient catalog: maps what a recipe says ("½ medium onion, diced") to
// what you actually buy ("1 onion"). Recipes keep their original quantities;
// the catalog is used only when building shopping lists.

export type RoundingMode = 'ceil' | 'none';

export interface CatalogEntry {
  id: string;
  /** Canonical display name used on the shopping list. */
  name: string;
  aliases: string[];
  aisle: string;
  /**
   * The unit you buy this in. '' means "each" (shown without a unit,
   * e.g. "2 onions"). Otherwise a singular word such as "head" or "bunch".
   */
  purchaseUnit: string;
  /** Plural display for purchaseUnit (omit when purchaseUnit is ''). */
  purchaseUnitPlural?: string;
  /**
   * How many purchase units one recipe unit equals.
   * Keys are normalized recipe units; '' is a count with no unit ("2 onions").
   */
  conversions: Record<string, number>;
  /** Assumed unit when a recipe gives a bare count whose name implies one
   *  (e.g. "3 garlic cloves" parses as unit '' / name "garlic cloves"). */
  impliedUnit?: string;
  /** Step to round the total up to (default 1). */
  roundStep?: number;
  defaultPantryStaple?: boolean;
}

const e = (entry: CatalogEntry): CatalogEntry => entry;

export const STARTER_CATALOG: CatalogEntry[] = [
  e({
    id: 'onion', name: 'onion', aliases: ['yellow onion', 'white onion', 'red onion', 'sweet onion', 'brown onion'],
    aisle: 'Produce', purchaseUnit: '',
    conversions: { '': 1, small: 1, medium: 1, large: 1, cup: 1 },
  }),
  e({
    id: 'garlic', name: 'garlic', aliases: ['garlic clove', 'clove garlic', 'cloves garlic', 'fresh garlic'],
    aisle: 'Produce', purchaseUnit: 'head', purchaseUnitPlural: 'heads',
    conversions: { clove: 0.1, head: 1, '': 0.1 }, impliedUnit: 'clove',
  }),
  e({
    id: 'shallot', name: 'shallot', aliases: [],
    aisle: 'Produce', purchaseUnit: '',
    conversions: { '': 1, small: 1, medium: 1, large: 1 },
  }),
  e({
    id: 'green-onion', name: 'green onion', aliases: ['scallion', 'spring onion'],
    aisle: 'Produce', purchaseUnit: 'bunch', purchaseUnitPlural: 'bunches',
    conversions: { '': 0.125, bunch: 1, stalk: 0.125 },
  }),
  e({
    id: 'lemon', name: 'lemon', aliases: [],
    aisle: 'Produce', purchaseUnit: '',
    conversions: { '': 1, small: 1, medium: 1, large: 1, tbsp: 1 / 3, tsp: 1 / 9, cup: 5 },
  }),
  e({
    id: 'lime', name: 'lime', aliases: [],
    aisle: 'Produce', purchaseUnit: '',
    conversions: { '': 1, small: 1, medium: 1, large: 1, tbsp: 1 / 2, tsp: 1 / 6, cup: 8 },
  }),
  e({
    id: 'potato', name: 'potato', aliases: ['russet potato', 'yukon gold potato', 'gold potato'],
    aisle: 'Produce', purchaseUnit: '',
    conversions: { '': 1, small: 1, medium: 1, large: 1 },
  }),
  e({
    id: 'carrot', name: 'carrot', aliases: [],
    aisle: 'Produce', purchaseUnit: '',
    conversions: { '': 1, small: 1, medium: 1, large: 1, cup: 2 },
  }),
  e({
    id: 'celery', name: 'celery', aliases: ['celery stalk', 'celery rib', 'stalk celery'],
    aisle: 'Produce', purchaseUnit: 'bunch', purchaseUnitPlural: 'bunches',
    conversions: { '': 0.1, stalk: 0.1, rib: 0.1, cup: 0.25, bunch: 1 }, impliedUnit: 'stalk',
  }),
  e({
    id: 'bell-pepper', name: 'bell pepper', aliases: ['red bell pepper', 'green bell pepper', 'yellow bell pepper', 'orange bell pepper'],
    aisle: 'Produce', purchaseUnit: '',
    conversions: { '': 1, small: 1, medium: 1, large: 1, cup: 0.75 },
  }),
  e({
    id: 'tomato', name: 'tomato', aliases: ['roma tomato', 'plum tomato', 'vine tomato'],
    aisle: 'Produce', purchaseUnit: '',
    conversions: { '': 1, small: 1, medium: 1, large: 1, cup: 1 },
  }),
  e({
    id: 'cilantro', name: 'cilantro', aliases: ['fresh cilantro', 'coriander leaves'],
    aisle: 'Produce', purchaseUnit: 'bunch', purchaseUnitPlural: 'bunches',
    conversions: { bunch: 1, cup: 0.5, tbsp: 1 / 32, '': 1 },
  }),
  e({
    id: 'parsley', name: 'parsley', aliases: ['fresh parsley', 'flat-leaf parsley', 'italian parsley'],
    aisle: 'Produce', purchaseUnit: 'bunch', purchaseUnitPlural: 'bunches',
    conversions: { bunch: 1, cup: 0.5, tbsp: 1 / 32, '': 1 },
  }),
  e({
    id: 'ginger', name: 'ginger', aliases: ['fresh ginger', 'ginger root'],
    aisle: 'Produce', purchaseUnit: 'piece', purchaseUnitPlural: 'pieces',
    conversions: { tbsp: 0.1, tsp: 1 / 30, inch: 0.25, piece: 1, '': 1 },
  }),
  e({
    id: 'egg', name: 'egg', aliases: [],
    aisle: 'Dairy & eggs', purchaseUnit: '',
    conversions: { '': 1, large: 1, medium: 1, small: 1 },
  }),
  e({
    id: 'butter', name: 'butter', aliases: ['unsalted butter', 'salted butter'],
    aisle: 'Dairy & eggs', purchaseUnit: 'stick', purchaseUnitPlural: 'sticks',
    conversions: { stick: 1, tbsp: 1 / 8, cup: 2, tsp: 1 / 24 },
    defaultPantryStaple: true,
  }),
];

const UNIT_ALIASES: Record<string, string> = {
  cups: 'cup', c: 'cup',
  teaspoon: 'tsp', teaspoons: 'tsp', tsps: 'tsp',
  tablespoon: 'tbsp', tablespoons: 'tbsp', tbsps: 'tbsp', tbs: 'tbsp',
  gram: 'g', grams: 'g',
  kilogram: 'kg', kilograms: 'kg',
  ounce: 'oz', ounces: 'oz',
  pound: 'lb', pounds: 'lb', lbs: 'lb',
  milliliter: 'ml', milliliters: 'ml',
  liter: 'l', liters: 'l',
  cloves: 'clove', slices: 'slice', pieces: 'piece', cans: 'can',
  stalks: 'stalk', ribs: 'rib', sticks: 'stick', bunches: 'bunch', heads: 'head',
  inches: 'inch', '"': 'inch',
};

export function normalizeUnit(unit: string): string {
  const u = unit.toLowerCase().trim().replace(/\.$/, '');
  return UNIT_ALIASES[u] ?? u;
}

const LEADING_NOISE = /^(?:fresh|large|medium|small|big|whole|ripe|firm|organic)\s+/;

function singularCandidates(word: string): string[] {
  const out = [word];
  if (word.endsWith('ies')) out.push(`${word.slice(0, -3)}y`);
  if (word.endsWith('oes')) out.push(word.slice(0, -2));
  if (word.endsWith('es')) out.push(word.slice(0, -2));
  if (word.endsWith('s')) out.push(word.slice(0, -1));
  return out;
}

function nameCandidates(rawName: string): string[] {
  let name = rawName.toLowerCase().trim();
  name = name.replace(/\([^)]*\)/g, ' ').split(',')[0].replace(/\s+/g, ' ').trim();
  const bases = new Set<string>([name]);
  let stripped = name;
  while (LEADING_NOISE.test(stripped)) {
    stripped = stripped.replace(LEADING_NOISE, '');
    bases.add(stripped);
  }
  const out: string[] = [];
  bases.forEach((b) => {
    const words = b.split(' ');
    const last = words.pop() as string;
    for (const s of singularCandidates(last)) out.push([...words, s].join(' '));
  });
  return out;
}

export type CatalogIndex = Map<string, CatalogEntry>;

export function buildIndex(entries: CatalogEntry[]): CatalogIndex {
  const index: CatalogIndex = new Map();
  for (const entry of entries) {
    index.set(entry.name.toLowerCase(), entry);
    for (const alias of entry.aliases) index.set(alias.toLowerCase(), entry);
  }
  return index;
}

const DEFAULT_INDEX = buildIndex(STARTER_CATALOG);

export function findCatalogEntry(
  name: string,
  index: CatalogIndex = DEFAULT_INDEX
): CatalogEntry | null {
  for (const candidate of nameCandidates(name)) {
    const hit = index.get(candidate);
    if (hit) return hit;
  }
  return null;
}

/**
 * Convert a recipe amount to purchase units. Returns null when the catalog
 * has no way to convert this unit (caller falls back to the as-written unit).
 */
export function toPurchaseUnits(
  entry: CatalogEntry,
  quantity: number,
  recipeUnit: string,
  recipeName: string
): number | null {
  let unit = normalizeUnit(recipeUnit);
  // "3 garlic cloves": bare count whose name carries the unit.
  if (unit === '' && entry.impliedUnit && /clove|stalk|rib/.test(recipeName.toLowerCase())) {
    unit = entry.impliedUnit;
  }
  const factor = entry.conversions[unit];
  if (factor === undefined) return null;
  return quantity * factor;
}

export function roundForPurchase(entry: CatalogEntry, amount: number): number {
  const step = entry.roundStep ?? 1;
  // Guard float noise (e.g. 3.0000000004 should not round up to 4).
  const scaled = Math.round((amount / step) * 1e6) / 1e6;
  return Math.max(step, Math.ceil(scaled) * step);
}

export function purchaseUnitLabel(entry: CatalogEntry, quantity: number): string {
  if (entry.purchaseUnit === '') return '';
  return quantity === 1 ? entry.purchaseUnit : entry.purchaseUnitPlural ?? `${entry.purchaseUnit}s`;
}

/** Name to show on the list; pluralizes simple count nouns ("2 onions"). */
export function purchaseNameLabel(entry: CatalogEntry, quantity: number): string {
  if (entry.purchaseUnit !== '' || quantity === 1) return entry.name;
  const n = entry.name;
  if (/(?:o|ch|sh|s|x)$/.test(n)) return `${n}es`;
  if (n.endsWith('y')) return `${n.slice(0, -1)}ies`;
  return `${n}s`;
}
