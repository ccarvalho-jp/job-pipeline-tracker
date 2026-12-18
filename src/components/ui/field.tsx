import type { InputHTMLAttributes, ReactNode } from 'react';

import { cx } from './cx';

export type FieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & {
  /** Used for the input id and to wire the label, hint and error message. */
  id: string;
  /** Visible label text; becomes the input's accessible name. */
  label: string;
  /** Short helper text shown under the input (linked with aria-describedby). */
  hint?: ReactNode;
  /** Validation message shown under the input; also sets aria-invalid. */
  error?: string | null;
  /** Applied to the outer wrapper, not the input. */
  className?: string;
};

/**
 * Labelled text input with optional hint and error.
 * Inputs are 48px tall with 16px text so they stay comfortable on touch screens.
 */
export function Field({ id, label, hint, error, className, ...inputProps }: FieldProps) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cx('flex flex-col gap-2', className)}>
      <label htmlFor={id} className="text-sm font-semibold text-ink">
        {label}
      </label>
      <input
        id={id}
        aria-describedby={describedBy}
        aria-invalid={error ? true : undefined}
        className={cx(
          'h-12 w-full rounded-field border bg-card px-3.5 text-base text-ink shadow-[inset_0_1px_2px_rgba(29,27,23,0.05)] transition-[border-color,box-shadow] duration-150 placeholder:text-ink-muted hover:border-ink-muted disabled:cursor-not-allowed disabled:bg-paper-deep/50 disabled:text-ink-muted',
          error ? 'border-sienna' : 'border-line-strong',
        )}
        {...inputProps}
      />
      {hint ? (
        <p id={hintId} className="text-[0.8125rem] leading-snug text-ink-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="text-[0.8125rem] font-medium leading-snug text-sienna-deep">
          {error}
        </p>
      ) : null}
    </div>
  );
}