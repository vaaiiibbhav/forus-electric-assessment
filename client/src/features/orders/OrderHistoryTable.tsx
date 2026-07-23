import { useState } from 'react';
import { cn } from '../../lib/cn';
import type { Order } from '../../types';
import { OrderAuditTrail } from './OrderAuditTrail';
import { OrderStatusBadge } from './OrderStatusBadge';

/** e.g. "23 Jul 2026, 14:05". */
function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** The per-line breakdown, shown when an order row is expanded. */
function ItemBreakdown({ order }: { order: Order }) {
  return (
    <div className="overflow-hidden rounded-md border border-rule">
      <div className="grid grid-cols-[1fr_auto_auto_auto] gap-3 border-b border-rule bg-paper/60 px-3 py-1.5">
        <span className="eyebrow">SKU</span>
        <span className="eyebrow w-16 text-right">Requested</span>
        <span className="eyebrow w-16 text-right">Fulfilled</span>
        <span className="eyebrow w-16 text-right">Backorder</span>
      </div>
      {order.items.map((item) => (
        <div
          key={item.sku}
          className="grid grid-cols-[1fr_auto_auto_auto] gap-3 border-b border-rule/70 px-3 py-1.5 text-sm last:border-0"
        >
          <span className="tabular font-medium text-ink-800">{item.sku}</span>
          <span className="tabular w-16 text-right text-ink-600">{item.requestedQty}</span>
          <span className="tabular w-16 text-right font-medium text-stock-ok">{item.fulfilledQty}</span>
          <span
            className={cn(
              'tabular w-16 text-right font-medium',
              item.backorderedQty > 0 ? 'text-stock-out' : 'text-ink-400',
            )}
          >
            {item.backorderedQty}
          </span>
        </div>
      ))}
    </div>
  );
}

interface OrderHistoryTableProps {
  orders: Order[];
}

export function OrderHistoryTable({ orders }: OrderHistoryTableProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  return (
    <div className="overflow-hidden rounded-card border border-rule bg-surface">
      {/* Column header (desktop). */}
      <div className="hidden grid-cols-[auto_1fr_auto_auto_auto] gap-4 border-b border-rule bg-paper/60 px-4 py-2.5 md:grid">
        <span className="eyebrow w-6" />
        <span className="eyebrow">Order</span>
        <span className="eyebrow w-40 text-right">Placed</span>
        <span className="eyebrow w-24 text-right">Fulfilled</span>
        <span className="eyebrow w-28 text-right">Status</span>
      </div>

      <ul className="divide-y divide-rule">
        {orders.map((order) => {
          const expanded = expandedId === order.id;

          return (
            <li key={order.id}>
              <button
                type="button"
                onClick={() => setExpandedId(expanded ? null : order.id)}
                aria-expanded={expanded}
                className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-paper/70 md:grid md:grid-cols-[auto_1fr_auto_auto_auto] md:gap-4"
              >
                <svg
                  viewBox="0 0 16 16"
                  className={cn(
                    'h-4 w-4 shrink-0 text-ink-400 transition-transform',
                    expanded && 'rotate-90',
                  )}
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="M6 4l4 4-4 4" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>

                <span className="tabular min-w-0 flex-1 truncate font-medium text-ink-900">
                  {order.orderId}
                  <span className="ml-2 text-xs font-normal text-ink-400">
                    {order.items.length} {order.items.length === 1 ? 'line' : 'lines'}
                  </span>
                </span>

                <span className="hidden w-40 text-right text-xs text-ink-400 md:block">
                  {formatDate(order.createdAt)}
                </span>

                <span className="tabular hidden w-24 text-right text-sm text-ink-600 md:block">
                  {order.totalItemsFulfilled}/{order.totalItemsRequested}
                </span>

                <span className="w-28 text-right">
                  <OrderStatusBadge status={order.status} />
                </span>
              </button>

              {expanded && (
                <div className="flex flex-col gap-4 border-t border-rule bg-paper/40 px-4 py-4 md:pl-11">
                  <div className="text-xs text-ink-400 md:hidden">{formatDate(order.createdAt)}</div>
                  <ItemBreakdown order={order} />
                  <div>
                    <p className="eyebrow mb-2">Audit trail</p>
                    <OrderAuditTrail orderId={order.id} />
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
