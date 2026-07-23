import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

const CONTROL_BASE =
  'w-full rounded-md border bg-surface px-3 text-sm text-ink-800 transition-colors ' +
  'placeholder:text-ink-400/70 disabled:cursor-not-allowed disabled:bg-paper disabled:text-ink-400';

/** Error state is carried by border colour *and* the message, never colour alone. */
function controlTone(hasError: boolean): string {
  return hasError
    ? 'border-stock-out focus:border-stock-out'
    : 'border-rule-strong hover:border-ink-400/60 focus:border-signal-500';
}

interface FieldShellProps {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

function FieldShell({ id, label, error, hint, children }: FieldShellProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="eyebrow">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs font-medium text-stock-out">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-xs text-ink-400">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

interface InputFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  error?: string;
  hint?: string;
  /** Renders the value in the tabular mono face — for SKUs and quantities. */
  mono?: boolean;
}

export function InputField({ label, error, hint, mono, className, ...props }: InputFieldProps) {
  const id = useId();

  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined}
        className={cn(CONTROL_BASE, controlTone(Boolean(error)), 'h-10', mono && 'tabular', className)}
        {...props}
      />
    </FieldShell>
  );
}

interface SelectFieldProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string;
  error?: string;
  hint?: string;
  children: ReactNode;
}

export function SelectField({ label, error, hint, className, children, ...props }: SelectFieldProps) {
  const id = useId();

  return (
    <FieldShell id={id} label={label} error={error} hint={hint}>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={cn(CONTROL_BASE, controlTone(Boolean(error)), 'h-10 cursor-pointer', className)}
        {...props}
      >
        {children}
      </select>
    </FieldShell>
  );
}
