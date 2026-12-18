import { describe, it, expect } from 'vitest';
import { combineIngredients, formatQuantity, overrideKey, parseQuantity, parseRange } from '../combine-ingredients';
import { scaleQuantityString } from '../scale';
import { findCatalogEntry, normalizeUnit, toPurchaseUnits } from '../catalog';
import { Recipe, MealPrepItem, Ingredient } from '@/types';

const ing = (name: string, quantity: string, unit = '', pantry = false): Ingredient => ({
  id: `${name}-${quantity}`, name, quantity, unit, isPantryStaple: pantry,
});

const recipe = (id: string, ingredients: Ingredient[], servings = 4): Recipe => ({
  id, name: `Recipe ${id}`, servings, ingredients, cookingInfo: [], steps: [],
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
});

const item = (r: Recipe, servings = r.servings): MealPrepItem => ({
  recipeId: r.id, recipe: r, servings,
});

describe('findCatalogEntry', () => {
  it.each([
    ['onion', 'onion'], ['Onions', 'onion'], ['yellow onion', 'onion'],
    ['large onion, diced', 'onion'], ['garlic cloves', 'garlic'],
    ['Eggs', 'egg'], ['tomatoes', 'tomato'], ['potatoes', 'potato'],
    ['scallions', 'green onion'], ['fresh cilantro', 'cilantro'],
  ])('%s -> %s', (input, id) => {
    expect(findCatalogEntry(input)?.name).toBe(id);
  });
  it('returns null for unknown ingredients', () => {
    expect(findCatalogEntry('saffron')).toBeNull();
  });
});

describe('normalizeUnit / toPurchaseUnits', () => {
  it('normalizes plural and long unit names', () => {
    expect(normalizeUnit('Tablespoons')).toBe('tbsp');
    expect(normalizeUnit('cloves')).toBe('clove');
  });
  it('returns null when the catalog cannot convert a unit', () => {
    const onion = findCatalogEntry('onion')!;
    expect(toPurchaseUnits(onion, 1, 'lb', 'onion')).toBeNull();
  });
});

describe('catalog-aware shopping list', () => {
  it('half a medium onion -> buy 1 onion, recipe untouched', () => {
    const r = recipe('a', [ing('onion', '1/2', 'medium')]);
    const [line] = combineIngredients([item(r)]);
    expect(line.totalQuantity).toBe(1);
    expect(line.displayName).toBe('onion');
    expect(r.ingredients[0].quantity).toBe('1/2');
    expect(r.ingredients[0].unit).toBe('medium');
  });

  it('sums across recipes before rounding: ½ + 1 + ¼ onion = 2', () => {
    const items = [
      item(recipe('a', [ing('onion', '½', 'medium')])),
      item(recipe('b', [ing('Onions', '1')])),
      item(recipe('c', [ing('yellow onion', '1/4', 'medium')])),
    ];
    const lines = combineIngredients(items);
    expect(lines).toHaveLength(1);
    expect(lines[0].exactQuantity).toBeCloseTo(1.75);
    expect(lines[0].totalQuantity).toBe(2);
    expect(lines[0].displayName).toBe('onions');
    expect(lines[0].originalQuantities).toHaveLength(3);
  });

  it('does not round up float noise (3 x 1/3 onion is 1, not 2)', () => {
    const r = recipe('a', [ing('onion', '1/3', 'medium')]);
    const lines = combineIngredients([item(r, 12)]); // x3
    expect(lines[0].totalQuantity).toBe(1);
  });

  it('garlic cloves -> heads', () => {
    const lines = combineIngredients([
      item(recipe('a', [ing('garlic', '3', 'cloves')])),
      item(recipe('b', [ing('garlic cloves', '4')])),
    ]);
    expect(lines).toHaveLength(1);
    expect(lines[0].totalQuantity).toBe(1);
    expect(lines[0].displayUnit).toBe('head');
  });

  it('scales with servings before converting', () => {
    const r = recipe('a', [ing('onion', '1', 'medium')], 4);
    const lines = combineIngredients([item(r, 6)]); // 1.5 onions
    expect(lines[0].exactQuantity).toBeCloseTo(1.5);
    expect(lines[0].totalQuantity).toBe(2);
  });

  it('falls back to as-written units when the catalog cannot convert', () => {
    const lines = combineIngredients([item(recipe('a', [ing('onion', '2', 'lb')]))]);
    expect(lines[0].catalogId).toBeUndefined();
    expect(lines[0].unit).toBe('lb');
    expect(lines[0].totalQuantity).toBe(2);
  });

  it('leaves unknown ingredients exactly as before', () => {
    const lines = combineIngredients([item(recipe('a', [ing('saffron', '1', 'pinch')]))]);
    expect(lines[0].catalogId).toBeUndefined();
    expect(lines[0].totalQuantity).toBe(1);
  });

  it('keeps pantry-staple logic: flagged only if every source is flagged', () => {
    const lines = combineIngredients([
      item(recipe('a', [ing('butter', '2', 'tbsp', true)])),
      item(recipe('b', [ing('butter', '2', 'tbsp', false)])),
    ]);
    expect(lines[0].isPantryStaple).toBe(false);
    expect(lines[0].displayUnit).toBe('stick');
  });
});

describe('review fixes', () => {
  it('size words do not multiply purchase count (2 large onions -> 2)', () => {
    const [line] = combineIngredients([item(recipe('a', [ing('onion', '2', 'large')]))]);
    expect(line.totalQuantity).toBe(2);
  });

  it('mixed sizes: small + large onion = 2 onions', () => {
    const lines = combineIngredients([
      item(recipe('a', [ing('onion', '1', 'small')])),
      item(recipe('b', [ing('onion', '1', 'large')])),
    ]);
    expect(lines[0].totalQuantity).toBe(2);
  });

  it('blank-quantity ingredient folds into the catalog row', () => {
    const lines = combineIngredients([
      item(recipe('a', [ing('onion', '2', 'large')])),
      item(recipe('b', [ing('onion', '')])),
    ]);
    expect(lines).toHaveLength(1);
    expect(lines[0].totalQuantity).toBe(2);
    expect(lines[0].originalQuantities).toHaveLength(2);
  });

  it('a lone blank-quantity catalog item stays blank (not rounded up to 1)', () => {
    const [line] = combineIngredients([item(recipe('a', [ing('onion', '')]))]);
    expect(line.totalQuantity).toBe(0);
  });

  it('non-convertible unit stays a separate as-written row', () => {
    const lines = combineIngredients([
      item(recipe('a', [ing('onion', '1')])),
      item(recipe('b', [ing('onion', '1', 'can')])),
    ]);
    expect(lines).toHaveLength(2);
  });

  it('overrides key by catalog id so wording/pluralization cannot break them', () => {
    const a = combineIngredients([item(recipe('a', [ing('yellow onion', '1')]))])[0];
    const b = combineIngredients([item(recipe('b', [ing('onions', '3')]))])[0];
    expect(overrideKey(a)).toBe('catalog:onion');
    expect(overrideKey(a)).toBe(overrideKey(b));
    const plain = combineIngredients([item(recipe('c', [ing('Saffron', '1', 'pinch')]))])[0];
    expect(overrideKey(plain)).toBe('saffron|pinch');
  });

  it('plural labels: potatoes, tomatoes, eggs', () => {
    const lines = combineIngredients([
      item(recipe('a', [ing('potato', '2'), ing('tomato', '2'), ing('egg', '2')])),
    ]);
    const names = lines.map((l) => l.displayName).sort();
    expect(names).toEqual(['eggs', 'potatoes', 'tomatoes']);
  });
});

describe('range and mixed-number quantities', () => {
  it.each([
    ['1-1/2', 1.5],
    ['2-3', 3],
    ['2 to 3', 3],
    ['1 - 1 1/2', 1.5],
    ['pinch to taste', 0],
  ])('parseQuantity(%s) = %s', (q, expected) => {
    expect(parseQuantity(q)).toBeCloseTo(expected as number);
  });

  it('parseRange ignores mixed numbers and reversed ranges', () => {
    expect(parseRange('1-1/2')).toBeNull();
    expect(parseRange('3-2')).toBeNull();
    expect(parseRange('2-3')).toEqual({ lo: 2, hi: 3 });
  });

  it('scales a hyphenated mixed number as one value', () => {
    expect(scaleQuantityString('1-1/2', 2)).toBe('3');
  });
});

describe('formatQuantity fractions', () => {
  it.each([
    [0.125, '⅛'], [0.375, '⅜'], [0.625, '⅝'], [0.875, '⅞'],
    [1.98, '2'], [2.01, '2'], [1.1, '1.1'], [0.0625, '0.06'], [0.004, '⅛'],
  ])('%s -> %s', (n, out) => {
    expect(formatQuantity(n as number)).toBe(out);
  });
  it('scaling 1/8 by 3 keeps eighths', () => {
    expect(scaleQuantityString('1/8', 3)).toBe('⅜');
  });
});
