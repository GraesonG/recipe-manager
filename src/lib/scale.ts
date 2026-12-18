import { formatQuantity, parseQuantity, parseRange } from './combine-ingredients';

// Display-only scaling. Recipes keep their original quantities; scaled
// values are always recomputed from the original and never stored.

/**
 * Scale a quantity string ("1 1/2", "½", "2-3") by a factor and format it
 * for display. Non-numeric or blank quantities ("to taste") are returned
 * unchanged.
 */
export function scaleQuantityString(quantity: string, factor: number): string {
  const trimmed = quantity.trim();
  if (!trimmed || !Number.isFinite(factor) || factor <= 0) return quantity;
  if (factor === 1) return quantity;

  const range = parseRange(trimmed);
  if (range) {
    return `${formatQuantity(range.lo * factor)}–${formatQuantity(range.hi * factor)}`;
  }

  const value = parseQuantity(trimmed);
  if (value <= 0) return quantity;
  return formatQuantity(value * factor);
}

export function scaleFactor(targetServings: number, originalServings: number): number {
  if (!originalServings || originalServings <= 0) return 1;
  return targetServings / originalServings;
}
