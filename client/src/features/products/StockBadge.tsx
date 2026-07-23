import { cn } from '../../lib/cn';
import type { Product } from '../../types';
import { STOCK_LABEL, stockState, type StockState } from './stock';

const TONE: Record<StockState, string> = {
  out: 'bg-stock-out-soft text-stock-out',
  low: 'bg-stock-low-soft text-stock-low',
  ok: 'bg-stock-ok-soft text-stock-ok',
};

/** Names the stock state in words, so the signal never rests on colour alone. */
export function StockBadge({ product }: { product: Product }) {
  const state = stockState(product);

  return (
    <span
      className={cn(
        'inline-flex items-center rounded px-1.5 py-0.5 text-[0.6875rem] font-semibold whitespace-nowrap',
        TONE[state],
      )}
    >
      {STOCK_LABEL[state]}
    </span>
  );
}
