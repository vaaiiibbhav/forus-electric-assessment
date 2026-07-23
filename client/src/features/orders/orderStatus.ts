import type { OrderStatus } from '../../types';

/**
 * Presentation for each order status, reusing the same stock-state tokens as
 * the dashboard so green/amber/red mean the same thing across the app.
 */
export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; badge: string; dot: string }
> = {
  FULFILLED: {
    label: 'Fulfilled',
    badge: 'bg-stock-ok-soft text-stock-ok',
    dot: 'bg-stock-ok',
  },
  PARTIALLY_FULFILLED: {
    label: 'Partial',
    badge: 'bg-stock-low-soft text-stock-low',
    dot: 'bg-stock-low',
  },
  BACKORDERED: {
    label: 'Backordered',
    badge: 'bg-stock-out-soft text-stock-out',
    dot: 'bg-stock-out',
  },
};
