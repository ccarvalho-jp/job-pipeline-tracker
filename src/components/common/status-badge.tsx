import { STATUS_LABELS, type ApplicationStatus } from '@/lib/domain/status';
import { cx } from '@/lib/format';

const STATUS_STYLES: Record<ApplicationStatus, string> = {
  APPLIED: 'border-stone-300 bg-stone-100 text-stone-800',
  SCREENING: 'border-sky-200 bg-sky-50 text-sky-900',
  INTERVIEW: 'border-amber-200 bg-amber-50 text-amber-900',
  OFFER: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  REJECTED: 'border-rose-200 bg-rose-50 text-rose-900',
};

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  return (
    <span
      className={cx(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap',
        STATUS_STYLES[status],
      )}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
