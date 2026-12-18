import type { ReactNode } from 'react';

import { cx } from './cx';

/**
 * Shared page measure: 1240px max width with generous, responsive gutters.
 * The app shell already wraps `{children}` in this container, so protected
 * pages can use full-width sections inside it.
 */
export const containerClass = 'mx-auto w-full max-w-[1240px] px-5 sm:px-8 lg:px-10';

export function Container({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx(containerClass, className)}>{children}</div>;
}