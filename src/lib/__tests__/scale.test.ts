import { describe, it, expect } from 'vitest';
import { scaleQuantityString, scaleFactor } from '../scale';
import { parseQuantity } from '../combine-ingredients';

describe('parseQuantity with unicode fractions', () => {
  it.each([
    ['½', 0.5],
    ['1½', 1.5],
    ['1 ½', 1.5],
    ['¾', 0.75],
    ['1 1/2', 1.5],
    ['2', 2],
  ])('%s -> %s', (input, expected) => {
    expect(parseQuantity(input)).toBeCloseTo(expected as number);
  });
});

describe('scaleQuantityString', () => {
  it.each([
    ['1', 2, '2'],
    ['1/2', 2, '1'],
    ['½', 3, '1 ½'],
    ['1 1/2', 2, '3'],
    ['2', 0.5, '1'],
    ['2-3', 2, '4–6'],
    ['2 to 3', 2, '4–6'],
  ])('%s x%s -> %s', (q, f, out) => {
    expect(scaleQuantityString(q, f as number)).toBe(out);
  });

  it('leaves non-numeric and blank quantities unchanged', () => {
    expect(scaleQuantityString('to taste', 2)).toBe('to taste');
    expect(scaleQuantityString('', 2)).toBe('');
  });

  it('returns original at factor 1', () => {
    expect(scaleQuantityString('1 1/2', 1)).toBe('1 1/2');
  });
});

describe('scaleFactor', () => {
  it('divides target by original', () => {
    expect(scaleFactor(8, 4)).toBe(2);
  });
  it('falls back to 1 for bad originals', () => {
    expect(scaleFactor(8, 0)).toBe(1);
  });
});
