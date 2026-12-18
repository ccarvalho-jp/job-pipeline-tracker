import { cx } from './cx';

const STAGES = ['Applied', 'Screening', 'Interview', 'Offer'] as const;

/**
 * Compact decorative funnel rail: four stage marks on a hairline.
 * `active` is how many marks are filled (1 = Applied … 4 = Offer).
 */
export function StageBar({
  active = 1,
  tone = 'pine',
  className,
}: {
  active?: 1 | 2 | 3 | 4;
  tone?: 'pine' | 'paper' | 'ink';
  className?: string;
}) {
  const filled = tone === 'paper' ? 'bg-paper' : tone === 'ink' ? 'bg-ink' : 'bg-pine';
  const hollow =
    tone === 'paper'
      ? 'border border-paper/60 bg-transparent'
      : tone === 'ink'
        ? 'border border-ink/35 bg-transparent'
        : 'border border-pine/40 bg-transparent';
  const connectorOn = tone === 'paper' ? 'bg-paper/80' : tone === 'ink' ? 'bg-ink/70' : 'bg-pine/80';
  const connectorOff =
    tone === 'paper' ? 'bg-paper/25' : tone === 'ink' ? 'bg-ink/15' : 'bg-pine/20';

  return (
    <span aria-hidden="true" className={cx('inline-flex items-center', className)}>
      {STAGES.map((stage, index) => {
        const on = index < active;
        return (
          <span key={stage} className="inline-flex items-center">
            {index > 0 ? (
              <span
                className={cx('mx-1 h-px w-3.5', index < active ? connectorOn : connectorOff)}
              />
            ) : null}
            <span className={cx('size-[7px] rounded-full', on ? filled : hollow)} />
          </span>
        );
      })}
    </span>
  );
}

const FUNNEL: ReadonlyArray<{ name: string; note: string; muted?: boolean }> = [
  { name: 'Applied', note: 'Paste a job link and the role lands on your board.' },
  { name: 'Screening', note: 'A recruiter replies. The response clock starts.' },
  { name: 'Interview', note: 'Rounds, dates and notes, kept in order.' },
  { name: 'Offer', note: 'The end of the funnel you are working toward.' },
  { name: 'Rejected', note: 'Kept for the record, out of the way.', muted: true },
];

/**
 * Vertical stage rail for the pine panels on the sign-in and register pages.
 * Real content (a list), so it is not hidden from assistive tech.
 */
export function StageList({ className }: { className?: string }) {
  return (
    <ol className={cx('relative space-y-4', className)}>
      <span
        aria-hidden="true"
        className="absolute bottom-3 left-[5px] top-3 w-px bg-paper/15"
      />
      {FUNNEL.map((stage) => (
        <li key={stage.name} className="relative flex gap-4">
          <span
            aria-hidden="true"
            className={cx(
              'relative z-[1] mt-[5px] size-[11px] shrink-0 rounded-full',
              stage.muted
                ? 'border border-paper/50 bg-pine'
                : 'bg-paper shadow-[0_0_0_4px_var(--color-pine)]',
            )}
          />
          <div className="min-w-0">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-paper/85">
              {stage.name}
            </p>
            <p className="mt-0.5 text-[13px] leading-relaxed text-paper/65">{stage.note}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}