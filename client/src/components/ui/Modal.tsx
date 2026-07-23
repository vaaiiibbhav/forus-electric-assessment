import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: 'sm' | 'md';
}

/**
 * Built on the native <dialog> element, which gives real focus trapping, Esc to
 * close, focus restored to the trigger, and top-layer stacking for free —
 * all of which a hand-rolled div gets subtly wrong.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    // Fires on Esc. Cancel the default close so React state stays the source
    // of truth and the parent can run its own teardown.
    const handleCancel = (event: Event) => {
      event.preventDefault();
      onClose();
    };

    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, [onClose]);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="modal-title"
      aria-describedby={description ? 'modal-description' : undefined}
      // The dialog element itself is the positioning context; the backdrop is
      // styled via the ::backdrop pseudo-element in the class list below.
      className={cn(
        'm-auto w-[calc(100vw-2rem)] rounded-card border border-rule bg-surface p-0 text-ink-800 shadow-2xl',
        'backdrop:bg-ink-900/45 backdrop:animate-overlay-in animate-dialog-in',
        size === 'sm' ? 'max-w-sm' : 'max-w-lg',
      )}
      // Clicking the backdrop lands on the dialog itself, not its children.
      onClick={(event) => {
        if (event.target === dialogRef.current) onClose();
      }}
    >
      <div className="flex items-start justify-between gap-4 border-b border-rule px-5 py-4">
        <div>
          <h2 id="modal-title" className="text-base font-semibold text-ink-900">
            {title}
          </h2>
          {description && (
            <p id="modal-description" className="mt-0.5 text-sm text-ink-400">
              {description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-1 -mt-1 rounded-md p-1.5 text-ink-400 transition-colors hover:bg-ink-800/6 hover:text-ink-800"
        >
          <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" aria-hidden="true">
            <path
              d="M4 4l8 8M12 4l-8 8"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>

      <div className="px-5 py-5">{children}</div>

      {footer && (
        <div className="flex justify-end gap-2 border-t border-rule bg-paper/60 px-5 py-3.5">
          {footer}
        </div>
      )}
    </dialog>
  );
}
