import { Button } from '../../components/ui/Button';

/** Skeleton rows shaped like the table they replace, to avoid a layout jump. */
export function ProductTableSkeleton() {
  return (
    <div className="overflow-hidden rounded-card border border-rule bg-surface" aria-hidden="true">
      <div className="h-10 border-b border-rule bg-paper/60" />
      {Array.from({ length: 6 }, (_, index) => (
        <div key={index} className="flex items-center gap-4 border-b border-rule/70 px-4 py-3.5 last:border-0">
          <div className="h-3 w-20 animate-pulse rounded bg-rule" />
          <div className="h-3 w-48 animate-pulse rounded bg-rule" />
          <div className="ml-auto h-3 w-12 animate-pulse rounded bg-rule" />
          <div className="h-1.5 w-32 animate-pulse rounded-full bg-rule" />
        </div>
      ))}
    </div>
  );
}

export function EmptyCatalogue({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="rounded-card border border-dashed border-rule-strong bg-surface px-6 py-14 text-center">
      <svg viewBox="0 0 48 48" className="mx-auto h-10 w-10 text-ink-300" aria-hidden="true" fill="none">
        <rect x="7" y="14" width="34" height="26" rx="3" stroke="currentColor" strokeWidth="2" />
        <path d="M7 22h34M18 14V9h12v5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        <path d="M20 30h8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <h2 className="mt-4 text-base font-semibold text-ink-900">The stockroom is empty</h2>
      <p className="mx-auto mt-1 max-w-sm text-sm text-ink-400">
        Add your first part to start tracking quantities and reorder points.
      </p>
      <Button onClick={onAdd} className="mt-5">
        Add your first product
      </Button>
    </div>
  );
}

export function NoMatches({ onClear }: { onClear: () => void }) {
  return (
    <div className="rounded-card border border-rule bg-surface px-6 py-12 text-center">
      <h2 className="text-sm font-semibold text-ink-900">No parts match these filters</h2>
      <p className="mt-1 text-sm text-ink-400">Try a different search term or clear the filters.</p>
      <Button variant="secondary" size="sm" onClick={onClear} className="mt-4">
        Clear filters
      </Button>
    </div>
  );
}

export function LoadFailed({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div
      role="alert"
      className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-stock-out/30 bg-stock-out-soft px-4 py-3.5"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-stock-out">Could not load your products</p>
        <p className="mt-0.5 text-sm text-ink-600">{message}</p>
      </div>
      <Button variant="secondary" size="sm" onClick={onRetry}>
        Try again
      </Button>
    </div>
  );
}
