import type { Product } from '../../types';
import { stockState } from './stock';

interface ReorderPanelProps {
  products: Product[];
  /** Jumps to the item's row in the table below. */
  onSelect: (product: Product) => void;
}

/**
 * The low-stock warning, written as a work queue rather than an alert: it says
 * what to order and how far short each part is, which is the action the
 * warning exists to prompt. Renders nothing when the shelves are healthy.
 */
export function ReorderPanel({ products, onSelect }: ReorderPanelProps) {
  if (products.length === 0) return null;

  const outOfStock = products.filter((product) => stockState(product) === 'out').length;

  return (
    <section
      aria-labelledby="reorder-heading"
      className="rounded-card border border-rule border-l-2 border-l-stock-low bg-surface"
    >
      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 px-4 pt-3.5 pb-3">
        <h2 id="reorder-heading" className="text-sm font-semibold text-ink-900">
          {products.length} {products.length === 1 ? 'part needs' : 'parts need'} reordering
        </h2>
        <p className="text-xs text-ink-400">
          {outOfStock > 0
            ? `${outOfStock} out of stock · at or below reorder point`
            : 'At or below reorder point'}
        </p>
      </div>

      <ul className="flex flex-wrap gap-1.5 px-4 pb-3.5">
        {products.map((product) => {
          const out = stockState(product) === 'out';

          return (
            <li key={product.id}>
              <button
                type="button"
                onClick={() => onSelect(product)}
                className="group flex items-center gap-2 rounded border border-rule bg-paper/70 py-1 pr-2 pl-2.5 text-left transition-colors hover:border-rule-strong hover:bg-paper"
              >
                <span className="tabular text-[0.6875rem] font-medium text-ink-400">
                  {product.sku}
                </span>
                <span className="max-w-40 truncate text-xs text-ink-800">{product.name}</span>
                <span
                  className={`tabular text-[0.6875rem] font-semibold ${
                    out ? 'text-stock-out' : 'text-stock-low'
                  }`}
                >
                  {product.quantity}/{product.lowStockThreshold}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
