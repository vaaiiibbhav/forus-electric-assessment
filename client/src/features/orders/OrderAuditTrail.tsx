import { useEffect, useState } from 'react';
import { Spinner } from '../../components/ui/Spinner';
import { toRequestError } from '../../lib/errors';
import type { AuditLogEntry } from '../../types';
import { getOrder } from './order.api';

const ACTION_LABEL: Record<AuditLogEntry['action'], string> = {
  ORDER_CREATED: 'Order created',
  STOCK_DEDUCTED: 'Stock deducted',
  ITEM_BACKORDERED: 'Item backordered',
};

/** Renders one audit entry as a plain-language sentence. */
function describe(entry: AuditLogEntry): string {
  const d = entry.details;
  switch (entry.action) {
    case 'ORDER_CREATED':
      return `Status ${d.status}, ${d.totalItemsFulfilled}/${d.totalItemsRequested} units fulfilled.`;
    case 'STOCK_DEDUCTED':
      return `${d.sku}: deducted ${d.deductedQty} (stock ${d.stockBefore} → ${d.stockAfter}).`;
    case 'ITEM_BACKORDERED':
      return `${d.sku}: ${d.backorderedQty} backordered.`;
    default:
      return '';
  }
}

/**
 * The audit log for one order, fetched on demand when its row is expanded —
 * the durable record that each stock deduction actually happened.
 */
export function OrderAuditTrail({ orderId }: { orderId: string }) {
  const [entries, setEntries] = useState<AuditLogEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void (async () => {
      try {
        const { auditLog } = await getOrder(orderId);
        if (!cancelled) setEntries(auditLog);
      } catch (caught) {
        if (!cancelled) setError(toRequestError(caught).message);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [orderId]);

  if (error) {
    return <p className="text-xs text-stock-out">Could not load the audit trail: {error}</p>;
  }

  if (!entries) {
    return (
      <p className="flex items-center gap-2 text-xs text-ink-400">
        <Spinner className="h-3 w-3" /> Loading audit trail…
      </p>
    );
  }

  return (
    <ol className="flex flex-col gap-1.5">
      {entries.map((entry) => (
        <li key={entry.id} className="flex gap-2 text-xs">
          <span className="eyebrow mt-0.5 w-28 shrink-0 text-ink-400">
            {ACTION_LABEL[entry.action]}
          </span>
          <span className="tabular text-ink-600">{describe(entry)}</span>
        </li>
      ))}
    </ol>
  );
}
