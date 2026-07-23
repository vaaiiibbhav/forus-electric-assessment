import { cn } from '../../lib/cn';
import type { Product } from '../../types';
import { gaugeFillPercent, stockState, THRESHOLD_MARK_PERCENT, type StockState } from './stock';

const FILL_COLOR: Record<StockState, string> = {
  out: 'bg-stock-out',
  low: 'bg-stock-low',
  ok: 'bg-stock-ok',
};

/**
 * Quantity read against its own reorder point.
 *
 * The reorder mark is pinned to the same x-position on every row, so the marks
 * form one vertical line down the column and any bar stopping short of it is a
 * part that needs ordering — readable in a single glance, without comparing
 * numbers row by row.
 */
export function StockGauge({ product }: { product: Product }) {
  const state = stockState(product);
  const fill = gaugeFillPercent(product);

  return (
    <div
      className="relative h-1.5 w-full min-w-24 overflow-hidden rounded-full bg-rule"
      role="meter"
      aria-valuenow={product.quantity}
      aria-valuemin={0}
      aria-valuetext={`${product.quantity} in stock, reorder at ${product.lowStockThreshold}`}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-300', FILL_COLOR[state])}
        style={{ width: `${fill}%` }}
      />
      <div
        className="absolute inset-y-0 w-px bg-ink-600"
        style={{ left: `${THRESHOLD_MARK_PERCENT}%` }}
        aria-hidden="true"
      />
    </div>
  );
}

/** The gauge's legend, shown once above the column it explains. */
export function StockGaugeLegend() {
  return (
    <span className="inline-flex items-center gap-1.5 text-[0.6875rem] text-ink-400">
      <span className="relative inline-block h-1.5 w-10 overflow-hidden rounded-full bg-rule">
        <span className="absolute inset-y-0 left-0 w-[55%] rounded-full bg-ink-400" />
        <span className="absolute inset-y-0 left-[55%] w-px bg-ink-600" />
      </span>
      reorder point
    </span>
  );
}
