import type { ReactNode } from 'react';
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react';

import { cx } from './cx';

export type AlertTone = 'error' | 'warning' | 'info' | 'success';

const tones: Record<AlertTone, { wrap: string; icon: typeof Info }> = {
  error: { wrap: 'border-sienna/30 bg-sienna-soft text-sienna-deep', icon: CircleAlert },
  warning: { wrap: 'border-ochre/30 bg-ochre-soft text-ochre-deep', icon: TriangleAlert },
  info: { wrap: 'border-pine/20 bg-pine-tint text-pine-deep', icon: Info },
  success: { wrap: 'border-pine/20 bg-pine-soft text-pine-deep', icon: CircleCheck },
};

/**
 * Inline message box. `error` is announced assertively (role="alert");
 * the other tones are polite status messages.
 */
export function Alert({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: AlertTone;
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  const { wrap, icon: Icon } = tones[tone];

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      aria-live={tone === 'error' ? 'assertive' : 'polite'}
      className={cx(
        'flex gap-3 rounded-field border px-4 py-3 text-sm leading-relaxed',
        wrap,
        className,
      )}
    >
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={2} />
      <div className="min-w-0">
        {title ? <p className="font-semibold">{title}</p> : null}
        <div className={title ? 'mt-0.5' : undefined}>{children}</div>
      </div>
    </div>
  );
}