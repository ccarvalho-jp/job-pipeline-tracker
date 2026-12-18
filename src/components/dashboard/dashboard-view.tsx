import Link from 'next/link';

import { cardClass } from '@/components/applications/form-controls';
import { RefreshAlertsButton } from '@/components/dashboard/refresh-alerts-button';
import { WeeklyChart } from '@/components/dashboard/weekly-chart';
import { ALERT_TYPE_LABELS } from '@/lib/domain/alerts';
import { PORTAL_LABELS } from '@/lib/domain/portal';
import { APPLICATION_STATUSES, STATUS_LABELS } from '@/lib/domain/status';
import { cx, formatDateTime, formatPercent } from '@/lib/format';
import type { AlertItem } from '@/server/services/alerts';
import type { DashboardData } from '@/server/services/metrics';

const STATUS_BAR: Record<(typeof APPLICATION_STATUSES)[number], string> = {
  APPLIED: 'bg-stone-400',
  SCREENING: 'bg-sky-500',
  INTERVIEW: 'bg-amber-500',
  OFFER: 'bg-emerald-600',
  REJECTED: 'bg-rose-500',
};

function StatCard({
  label,
  value,
  hint,
  testId,
}: {
  label: string;
  value: string;
  hint: string;
  testId: string;
}) {
  return (
    <div className={cx(cardClass, 'flex flex-col')}>
      <p className="text-sm font-medium text-stone-600">{label}</p>
      <p className="mt-2 text-3xl font-semibold tracking-tight text-stone-900 tabular-nums" data-testid={testId}>
        {value}
      </p>
      <p className="mt-2 text-xs leading-relaxed text-stone-500">{hint}</p>
    </div>
  );
}

function AlertRow({ alert }: { alert: AlertItem }) {
  return (
    <li
      data-testid="alert-item"
      data-alert-type={alert.type}
      className="flex flex-col gap-2 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 sm:flex-row sm:items-start sm:justify-between"
    >
      <div className="min-w-0">
        <span
          className={cx(
            'inline-flex rounded-full border px-2 py-0.5 text-[11px] font-medium',
            alert.type === 'STALE'
              ? 'border-amber-200 bg-amber-50 text-amber-900'
              : 'border-sky-200 bg-sky-50 text-sky-900',
          )}
        >
          {ALERT_TYPE_LABELS[alert.type]}
        </span>
        <p className="mt-1.5 text-sm font-medium text-stone-900">{alert.message}</p>
        <p className="mt-1 text-xs text-stone-500">
          {alert.followUpDueAt ? `Due ${formatDateTime(alert.followUpDueAt)}` : `Checked ${formatDateTime(alert.generatedAt)}`}
          {alert.emailedAt ? ' · emailed' : ''}
          {alert.emailError ? ' · email failed, will retry' : ''}
        </p>
      </div>
      <Link
        href={`/app/applications/${alert.applicationId}`}
        className="shrink-0 text-sm font-medium text-emerald-900 underline-offset-2 hover:underline"
      >
        Open application
      </Link>
    </li>
  );
}

export function DashboardView({ data }: { data: DashboardData }) {
  const { metrics, alerts, upcomingFollowUps, activeCount, emailConfigured } = data;
  const empty = metrics.total === 0;

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm leading-relaxed text-stone-600">
            Where your job search stands right now.
          </p>
        </div>
        <Link
          href="/app/applications/new"
          className="inline-flex min-h-11 items-center rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
        >
          New application
        </Link>
      </header>

      {empty ? (
        <section className={cx(cardClass, 'border-dashed text-center')}>
          <h2 className="text-lg font-semibold text-stone-900">Nothing tracked yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-stone-600">
            Add your first application and the numbers below will fill in as your pipeline moves:
            response rate, time to first reply, portal performance and weekly volume.
          </p>
          <Link
            href="/app/applications/new"
            className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-emerald-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
          >
            Add your first application
          </Link>
        </section>
      ) : (
        <>
          <section aria-label="Key numbers" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Applications"
              value={String(metrics.total)}
              hint={`${activeCount} still active in the funnel`}
              testId="stat-total"
            />
            <StatCard
              label="Response rate"
              value={formatPercent(metrics.responseRate)}
              hint={`${metrics.responded} of ${metrics.total} reached screening or later`}
              testId="stat-response-rate"
            />
            <StatCard
              label="Avg. time to first response"
              value={
                metrics.avgDaysToFirstResponse === null
                  ? '—'
                  : `${metrics.avgDaysToFirstResponse} ${metrics.avgDaysToFirstResponse === 1 ? 'day' : 'days'}`
              }
              hint={
                metrics.avgDaysToFirstResponse === null
                  ? 'No responses yet'
                  : 'From the applied date to the first reply'
              }
              testId="stat-avg-response"
            />
            <StatCard
              label="Offers"
              value={String(metrics.byStatus.OFFER)}
              hint={`${metrics.byStatus.REJECTED} rejected so far`}
              testId="stat-offers"
            />
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className={cardClass} aria-labelledby="status-heading">
              <h2 id="status-heading" className="text-base font-semibold text-stone-900">
                Applications by status
              </h2>
              <ul className="mt-4 space-y-3.5">
                {APPLICATION_STATUSES.map((status) => {
                  const count = metrics.byStatus[status];
                  const share = metrics.total === 0 ? 0 : Math.round((count / metrics.total) * 100);
                  return (
                    <li key={status} data-testid={`status-row-${status}`}>
                      <div className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-medium text-stone-800">{STATUS_LABELS[status]}</span>
                        <span className="text-stone-600 tabular-nums">
                          <strong className="font-semibold text-stone-900">{count}</strong>
                          <span className="ml-1.5 text-xs text-stone-500">{share}%</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-stone-100" aria-hidden="true">
                        <div
                          className={cx('h-full rounded-full', STATUS_BAR[status])}
                          style={{ width: `${share}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>

            <section className={cardClass} aria-labelledby="portal-heading">
              <h2 id="portal-heading" className="text-base font-semibold text-stone-900">
                Response rate by portal
              </h2>
              <p className="mt-1 text-xs text-stone-500">
                Share of applications per portal that reached Screening, Interview or Offer.
              </p>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Response rate by portal</caption>
                  <thead>
                    <tr className="border-b border-stone-200 text-xs text-stone-500">
                      <th scope="col" className="py-2 pr-3 font-medium">
                        Portal
                      </th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">
                        Apps
                      </th>
                      <th scope="col" className="py-2 pr-3 text-right font-medium">
                        Replies
                      </th>
                      <th scope="col" className="py-2 text-right font-medium">
                        Response rate
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {metrics.byPortal.map((row) => (
                      <tr
                        key={row.portal}
                        data-testid={`portal-row-${row.portal}`}
                        className="border-b border-stone-100 last:border-0"
                      >
                        <th scope="row" className="py-2.5 pr-3 font-medium text-stone-800">
                          {PORTAL_LABELS[row.portal]}
                        </th>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-stone-700">{row.total}</td>
                        <td className="py-2.5 pr-3 text-right tabular-nums text-stone-700">{row.responded}</td>
                        <td className="py-2.5 text-right font-semibold tabular-nums text-stone-900">
                          {formatPercent(row.responseRate)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <section className={cardClass} aria-labelledby="weekly-heading">
            <h2 id="weekly-heading" className="text-base font-semibold text-stone-900">
              Applications per week
            </h2>
            <WeeklyChart data={metrics.weekly} />
          </section>
        </>
      )}

      <section className={cardClass} aria-labelledby="alerts-heading">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="alerts-heading" className="text-base font-semibold text-stone-900">
              Needs attention
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Stale applications (no movement for 14+ days) and follow-ups that are due.
            </p>
          </div>
          <RefreshAlertsButton />
        </div>

        {!emailConfigured ? (
          <p className="mt-3 rounded-lg bg-stone-50 px-3 py-2 text-xs leading-relaxed text-stone-600">
            Email alerts are off. Set <code className="font-mono">RESEND_API_KEY</code> and{' '}
            <code className="font-mono">ALERT_EMAIL_FROM</code> to also receive the daily digest —
            until then alerts stay on this dashboard.
          </p>
        ) : null}

        {alerts.length === 0 ? (
          <p className="mt-4 text-sm text-stone-600">
            Nothing needs attention right now. Drag cards as things move, or hit “Check now”.
          </p>
        ) : (
          <ul className="mt-4 space-y-3" data-testid="alerts-list">
            {alerts.map((alert) => (
              <AlertRow key={alert.id} alert={alert} />
            ))}
          </ul>
        )}
      </section>

      <section className={cardClass} aria-labelledby="upcoming-heading">
        <h2 id="upcoming-heading" className="text-base font-semibold text-stone-900">
          Upcoming follow-ups
        </h2>
        {upcomingFollowUps.length === 0 ? (
          <p className="mt-3 text-sm text-stone-600">
            No upcoming reminders. Schedule one from any application page.
          </p>
        ) : (
          <ul className="mt-4 space-y-2.5">
            {upcomingFollowUps.map((followUp) => (
              <li
                key={followUp.id}
                data-testid="upcoming-follow-up"
                className="flex flex-col gap-1 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-medium text-stone-900">
                    {followUp.company} · {followUp.role}
                  </p>
                  <p className="text-xs text-stone-600">
                    {formatDateTime(followUp.dueAt)}
                    {followUp.note ? ` — ${followUp.note}` : ''}
                  </p>
                </div>
                <Link
                  href={`/app/applications/${followUp.applicationId}`}
                  className="shrink-0 text-sm font-medium text-emerald-900 underline-offset-2 hover:underline"
                >
                  Open application
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}