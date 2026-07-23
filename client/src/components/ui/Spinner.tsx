import { cn } from '../../lib/cn';

interface SpinnerProps {
  className?: string;
  label?: string;
}

export function Spinner({ className, label = 'Loading' }: SpinnerProps) {
  return (
    <span
      role="status"
      aria-label={label}
      className={cn(
        'inline-block animate-spin rounded-full border-2 border-current border-t-transparent',
        className ?? 'h-4 w-4',
      )}
    />
  );
}

/** Full-height spinner for route-level waits, e.g. session hydration. */
export function FullPageSpinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper text-ink-400">
      <div className="flex flex-col items-center gap-3">
        <Spinner className="h-6 w-6" label={label} />
        <p className="eyebrow">{label}</p>
      </div>
    </div>
  );
}
