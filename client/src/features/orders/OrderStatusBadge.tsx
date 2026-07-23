import { cn } from '../../lib/cn';
import type { OrderStatus } from '../../types';
import { ORDER_STATUS_META } from './orderStatus';

interface OrderStatusBadgeProps {
  status: OrderStatus;
  className?: string;
}

/** Green = Fulfilled, Amber = Partial, Red = Backordered. */
export function OrderStatusBadge({ status, className }: OrderStatusBadgeProps) {
  const meta = ORDER_STATUS_META[status];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[0.6875rem] font-semibold whitespace-nowrap',
        meta.badge,
        className,
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full', meta.dot)} aria-hidden="true" />
      {meta.label}
    </span>
  );
}
