import type { Product } from '../../types';

export type StockState = 'out' | 'low' | 'ok';

/**
 * The one rule the whole dashboard turns on: an item needs reordering when its
 * quantity has fallen to or below its threshold. Defined once so the banner,
 * the table badge and the gauge can never disagree.
 */
export function stockState(product: Product): StockState {
  if (product.quantity === 0) return 'out';
  if (product.quantity <= product.lowStockThreshold) return 'low';
  return 'ok';
}

export function isLowStock(product: Product): boolean {
  return stockState(product) !== 'ok';
}

export const STOCK_LABEL: Record<StockState, string> = {
  out: 'Out of stock',
  low: 'Reorder',
  ok: 'In stock',
};

/**
 * Where the reorder mark sits on every gauge. Fixing it at one position means
 * the notches line up down the column, so a glance along that vertical line
 * shows every item that has fallen short.
 */
export const THRESHOLD_MARK_PERCENT = 55;

/**
 * Fill width for a stock gauge, as a percentage.
 *
 * Scaled against the item's own threshold rather than a shared maximum: what
 * matters is how each part compares to its reorder point, not how a reel of
 * resistors compares to a box of calipers.
 */
export function gaugeFillPercent(product: Product): number {
  if (product.lowStockThreshold <= 0) {
    return product.quantity > 0 ? 100 : 0;
  }

  const ratio = product.quantity / product.lowStockThreshold;
  return Math.min(100, ratio * THRESHOLD_MARK_PERCENT);
}

/** Unique categories present in a result set, for the filter dropdown. */
export function collectCategories(products: Product[]): string[] {
  return [...new Set(products.map((product) => product.category))].sort((a, b) =>
    a.localeCompare(b),
  );
}
