import { cn } from '../../lib/cn';
import type { Order } from '../../types';
import { OrderStatusBadge } from './OrderStatusBadge';

/**
 * Post-placement feedback: the headline outcome plus a per-line breakdown of
 * what was fulfilled versus backordered — the honest answer to "did my order
 * go through", which for a partial order is "some of it".
 */
export function OrderResult({ order }: { order: Order }) {
  const headline =
    order.status === 'FULFILLED'
      ? 'Order fulfilled in full.'
      : order.status === 'BACKORDERED'
        ? 'Nothing could be fulfilled — everything is on backorder.'
        : `Fulfilled ${order.totalItemsFulfilled} of ${order.totalItemsRequested} units; the rest is on backorder.`;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="tabular text-xs text-ink-400">{order.orderId}</p>
          <p className="mt-0.5 text-sm text-ink-800">{headline}</p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      <ul className="overflow-hidden rounded-md border border-rule">
        <li className="grid grid-cols-[1fr_auto_auto_auto] gap-3 border-b border-rule bg-paper/60 px-3 py-2">
          <span className="eyebrow">SKU</span>
          <span className="eyebrow text-right">Requested</span>
          <span className="eyebrow text-right">Fulfilled</span>
          <span className="eyebrow text-right">Backorder</span>
        </li>
        {order.items.map((item) => {
          const short = item.backorderedQty > 0;
          return (
            <li
              key={item.sku}
              className="grid grid-cols-[1fr_auto_auto_auto] gap-3 border-b border-rule/70 px-3 py-2 text-sm last:border-0"
            >
              <span className="tabular font-medium text-ink-800">{item.sku}</span>
              <span className="tabular w-16 text-right text-ink-600">{item.requestedQty}</span>
              <span className="tabular w-16 text-right font-medium text-stock-ok">
                {item.fulfilledQty}
              </span>
              <span
                className={cn(
                  'tabular w-16 text-right font-medium',
                  short ? 'text-stock-out' : 'text-ink-400',
                )}
              >
                {item.backorderedQty}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
