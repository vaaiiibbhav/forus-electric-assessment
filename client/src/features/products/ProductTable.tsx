import { cn } from '../../lib/cn';
import type { Product, ProductSort } from '../../types';
import { Button } from '../../components/ui/Button';
import { StockBadge } from './StockBadge';
import { StockGauge, StockGaugeLegend } from './StockGauge';
import { isLowStock } from './stock';

interface ProductTableProps {
  products: Product[];
  sort: ProductSort;
  onSortChange: (sort: ProductSort) => void;
  onEdit: (product: Product) => void;
  onDelete: (product: Product) => void;
  /** Row to briefly outline, set when arriving from the reorder panel. */
  highlightedId?: string | null;
}

const SORTABLE = {
  name: 'Product',
  quantity: 'On hand',
} as const;

/** Cycles a column between ascending and descending. */
function nextSort(current: ProductSort, field: keyof typeof SORTABLE): ProductSort {
  return current === field ? (`-${field}` as ProductSort) : (field as ProductSort);
}

function SortButton({
  field,
  sort,
  onSortChange,
}: {
  field: keyof typeof SORTABLE;
  sort: ProductSort;
  onSortChange: (sort: ProductSort) => void;
}) {
  const active = sort === field || sort === `-${field}`;
  const descending = sort === `-${field}`;

  return (
    <button
      type="button"
      onClick={() => onSortChange(nextSort(sort, field))}
      aria-sort={active ? (descending ? 'descending' : 'ascending') : 'none'}
      className={cn(
        'eyebrow inline-flex items-center gap-1 transition-colors hover:text-ink-800',
        active && 'text-ink-800',
      )}
    >
      {SORTABLE[field]}
      <span aria-hidden="true" className={cn('text-[0.6rem]', !active && 'opacity-0')}>
        {descending ? '▼' : '▲'}
      </span>
    </button>
  );
}

export function ProductTable({
  products,
  sort,
  onSortChange,
  onEdit,
  onDelete,
  highlightedId,
}: ProductTableProps) {
  return (
    <div className="overflow-hidden rounded-card border border-rule bg-surface">
      {/* Desktop: a real table, because this is tabular data. */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr className="border-b border-rule bg-paper/60">
              <th scope="col" className="w-px px-4 py-2.5 text-left">
                <span className="eyebrow">SKU</span>
              </th>
              <th scope="col" className="px-4 py-2.5 text-left">
                <SortButton field="name" sort={sort} onSortChange={onSortChange} />
              </th>
              <th scope="col" className="px-4 py-2.5 text-left">
                <span className="eyebrow">Category</span>
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                <div className="flex justify-end">
                  <SortButton field="quantity" sort={sort} onSortChange={onSortChange} />
                </div>
              </th>
              <th scope="col" className="w-px px-4 py-2.5 text-right">
                <span className="eyebrow whitespace-nowrap">Reorder at</span>
              </th>
              <th scope="col" className="w-44 px-4 py-2.5 text-left">
                <StockGaugeLegend />
              </th>
              <th scope="col" className="px-4 py-2.5 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {products.map((product) => (
              <tr
                key={product.id}
                id={`product-${product.id}`}
                className={cn(
                  'group border-b border-rule/70 transition-colors last:border-0 hover:bg-paper/70',
                  highlightedId === product.id && 'bg-stock-low-soft',
                )}
              >
                <td className="tabular px-4 py-3 text-[0.8125rem] font-medium whitespace-nowrap text-ink-600">
                  {product.sku}
                </td>
                <td className="px-4 py-3 font-medium text-ink-900">{product.name}</td>
                <td className="px-4 py-3 text-ink-600">{product.category}</td>
                <td className="px-4 py-3 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <span
                      className={cn(
                        'tabular font-semibold',
                        isLowStock(product) ? 'text-stock-out' : 'text-ink-900',
                      )}
                    >
                      {product.quantity.toLocaleString()}
                    </span>
                    <StockBadge product={product} />
                  </div>
                </td>
                <td className="tabular px-4 py-3 text-right whitespace-nowrap text-ink-400">
                  {product.lowStockThreshold.toLocaleString()}
                </td>
                <td className="px-4 py-3">
                  <StockGauge product={product} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1 opacity-60 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <Button size="sm" variant="ghost" onClick={() => onEdit(product)}>
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => onDelete(product)}
                      className="text-stock-out hover:bg-stock-out-soft"
                    >
                      Delete
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile: the same rows as stacked cards, since a 7-column table is unusable here. */}
      <ul className="divide-y divide-rule md:hidden">
        {products.map((product) => (
          <li
            key={product.id}
            id={`product-mobile-${product.id}`}
            className={cn('p-4 text-sm', highlightedId === product.id && 'bg-stock-low-soft')}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate font-medium text-ink-900">{product.name}</p>
                <p className="tabular mt-0.5 text-xs text-ink-400">
                  {product.sku} · {product.category}
                </p>
              </div>
              <StockBadge product={product} />
            </div>

            <div className="mt-3">
              <StockGauge product={product} />
              <div className="mt-1.5 flex justify-between text-xs">
                <span className="tabular font-semibold text-ink-900">
                  {product.quantity.toLocaleString()} on hand
                </span>
                <span className="tabular text-ink-400">
                  reorder at {product.lowStockThreshold.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="mt-3 flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => onEdit(product)} className="flex-1">
                Edit
              </Button>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => onDelete(product)}
                className="flex-1 text-stock-out"
              >
                Delete
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
