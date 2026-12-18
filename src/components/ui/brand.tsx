import Link from 'next/link';

import { cx } from './cx';

/**
 * The stage rail: a short line with three filled marks and a ring at the end,
 * set in a pine tile. Used on its own or as part of the Wordmark.
 */
export function BrandMark({
  className,
  tone = 'pine',
}: {
  className?: string | undefined;
  tone?: 'pine' | 'paper' | undefined;
}) {
  return (
    <span
      aria-hidden="true"
      className={cx(
        'inline-grid size-9 shrink-0 place-items-center rounded-[0.7rem]',
        tone === 'pine'
          ? 'bg-pine text-paper shadow-[inset_0_0_0_1px_rgba(246,240,228,0.14)]'
          : 'bg-paper text-pine-deep shadow-[0_10px_24px_-14px_rgba(0,0,0,0.6)]',
        className,
      )}
    >
      <svg viewBox="0 0 28 28" fill="none" className="size-[22px]">
        <path
          d="M5 14h18.5"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.4"
        />
        <circle cx="7" cy="14" r="1.9" fill="currentColor" />
        <circle cx="12" cy="14" r="1.9" fill="currentColor" />
        <circle cx="17" cy="14" r="1.9" fill="currentColor" opacity="0.55" />
        <circle cx="22.5" cy="14" r="2.6" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </span>
  );
}

/**
 * Brand lockup. Renders a link when `href` is given, otherwise a plain span.
 * `tone="paper"` is for use on the pine surfaces.
 */
export function Wordmark({
  href,
  tone = 'ink',
  className,
  markClassName,
}: {
  href?: string | undefined;
  tone?: 'ink' | 'paper' | undefined;
  className?: string | undefined;
  markClassName?: string | undefined;
}) {
  const content = (
    <>
      <BrandMark tone={tone === 'paper' ? 'paper' : 'pine'} className={markClassName} />
      <span className="font-display text-[1.02rem] font-semibold leading-none tracking-[-0.012em] sm:text-[1.075rem]">
        Job Pipeline{' '}
        <span className={tone === 'paper' ? 'text-paper/70' : 'text-ink-muted'}>Tracker</span>
      </span>
    </>
  );

  const classes = cx('inline-flex items-center gap-2.5 rounded-[0.7rem]', className);

  if (!href) {
    return <span className={classes}>{content}</span>;
  }

  return (
    <Link href={href} className={cx(classes, 'group')}>
      {content}
    </Link>
  );
}