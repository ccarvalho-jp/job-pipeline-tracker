import type { ButtonHTMLAttributes } from 'react';

import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'on-dark' | 'on-dark-outline';
export type ButtonSize = 'sm' | 'md' | 'lg';

export type ButtonStyleOptions = {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  full?: boolean | undefined;
  className?: string | undefined;
};

const base =
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-sans font-semibold tracking-[-0.005em] transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-desk active:translate-y-px disabled:pointer-events-none disabled:opacity-60';

const sizes: Record<ButtonSize, string> = {
  sm: 'h-10 px-4 text-[0.8125rem]',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-[0.9375rem] sm:h-[3.25rem] sm:px-7 sm:text-base',
};

const variants: Record<ButtonVariant, string> = {
  primary:
    'bg-pine text-paper shadow-[0_1px_0_rgba(255,255,255,0.14)_inset,0_12px_24px_-14px_rgba(19,53,40,0.65)] hover:bg-pine-deep',
  secondary: 'border border-line-strong bg-card text-ink hover:border-ink hover:bg-white',
  ghost: 'text-pine hover:bg-pine-soft',
  'on-dark':
    'bg-paper text-pine-deep shadow-[0_12px_24px_-14px_rgba(0,0,0,0.45)] hover:bg-white',
  'on-dark-outline': 'border border-paper/40 text-paper hover:border-paper/80 hover:bg-paper/10',
};

/** Class names for a button or a link that should look like one. */
export function buttonClass({
  variant = 'primary',
  size = 'md',
  full = false,
  className,
}: ButtonStyleOptions = {}): string {
  return cx(base, sizes[size], variants[variant], full && 'w-full', className);
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  full?: boolean;
};

/** Plain button. Defaults to `type="button"`; pass `type="submit"` in forms. */
export function Button({
  variant = 'primary',
  size = 'md',
  full = false,
  className,
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button type={type} className={buttonClass({ variant, size, full, className })} {...props} />
  );
}

/** Inline text link with an editorial underline. */
export const linkClass =
  'rounded-sm font-semibold text-pine underline decoration-pine/35 decoration-[1.5px] underline-offset-[5px] transition-colors duration-150 hover:text-pine-deep hover:decoration-pine';
