import { useCallback, useMemo, useState } from 'react';
import { Header } from '../components/layout/Header';
import { Button } from '../components/ui/Button';
import { useToast } from '../hooks/useToast';
import type { Order, OrderLineInput } from '../types';
import { CreateOrderModal } from '../features/orders/CreateOrderModal';
import { OrderHistoryTable } from '../features/orders/OrderHistoryTable';
import { useOrders } from '../features/orders/useOrders';

/** Skeleton rows shaped like the history table. */
function HistorySkeleton() {
  return (
    <div className="overflow-hidden rounded-card border border-rule bg-surface" aria-hidden="true">
      <div className="h-10 border-b border-rule bg-paper/60" />
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-rule/70 px-4 py-4 last:border-0">
          <div className="h-3 w-24 animate-pulse rounded bg-rule" />
          <div className="ml-auto h-3 w-16 animate-pulse rounded bg-rule" />
          <div className="h-5 w-20 animate-pulse rounded bg-rule" />
        </div>
      ))}
    </div>
  );
}

function EmptyHistory({ onPlaceOrder }: { onPlaceOrder: () => void }) {
  return (
    <div className="rounded-card border border-dashed border-rule-strong bg-surface px-6 py-14 text-center">
      <svg viewBox="0 0 48 48" className="mx-auto h-10 w-10 text-ink-300" aria-hidden="true" fill="none">
        <path d="M8 12h5l3 20h20l3-14H14" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="19" cy="38" r="2.5" stroke="currentColor" strokeWidth="2" />
        <circle cx="34" cy="38" r="2.5" stroke="currentColor" strokeWidth="2" />
      </svg>
      <h2 className="mt-4 text-base font-semibold text-ink-900">No orders yet</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-ink-400">
        Place an order to draw down stock. Short lines are fulfilled as far as stock allows and the
        rest is recorded as backorder.
      </p>
      <Button onClick={onPlaceOrder} className="mt-5">
        Place your first order
      </Button>
    </div>
  );
}

export function OrdersPage() {
  const { notify } = useToast();
  const { orders, loading, error, refresh, placeOrder } = useOrders();
  const [modalOpen, setModalOpen] = useState(false);

  const summary = useMemo(() => {
    const backordered = orders.filter((o) => o.status !== 'FULFILLED').length;
    return { total: orders.length, backordered };
  }, [orders]);

  // Errors propagate to the modal so it can show them without closing.
  const handleSubmit = useCallback(
    async (items: OrderLineInput[]): Promise<Order> => {
      const order = await placeOrder(items);
      const message =
        order.status === 'FULFILLED'
          ? `Order ${order.orderId} fulfilled`
          : order.status === 'BACKORDERED'
            ? `Order ${order.orderId} fully backordered`
            : `Order ${order.orderId} partially fulfilled`;
      notify(message, order.status === 'FULFILLED' ? 'success' : 'error');
      return order;
    },
    [placeOrder, notify],
  );

  return (
    <div className="min-h-screen bg-paper">
      <Header />

      <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-8">
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-ink-900">Orders</h1>
              <p className="mt-1 text-sm text-ink-400">
                {loading
                  ? 'Loading your orders…'
                  : summary.total === 0
                    ? 'Fulfill orders against live stock.'
                    : `${summary.total} ${summary.total === 1 ? 'order' : 'orders'}` +
                      (summary.backordered > 0 ? ` · ${summary.backordered} with backorders` : '')}
              </p>
            </div>
            {(summary.total > 0 || loading) && (
              <Button onClick={() => setModalOpen(true)}>
                <svg viewBox="0 0 16 16" aria-hidden="true" className="h-3.5 w-3.5">
                  <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                </svg>
                Place order
              </Button>
            )}
          </div>

          {error ? (
            <div
              role="alert"
              className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-stock-out/30 bg-stock-out-soft px-4 py-3.5"
            >
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-stock-out">Could not load your orders</p>
                <p className="mt-0.5 text-sm text-ink-600">{error}</p>
              </div>
              <Button variant="secondary" size="sm" onClick={refresh}>
                Try again
              </Button>
            </div>
          ) : loading ? (
            <HistorySkeleton />
          ) : orders.length === 0 ? (
            <EmptyHistory onPlaceOrder={() => setModalOpen(true)} />
          ) : (
            <OrderHistoryTable orders={orders} />
          )}
        </div>
      </main>

      <CreateOrderModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSubmit}
      />
    </div>
  );
}
