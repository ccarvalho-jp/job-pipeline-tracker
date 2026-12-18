import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import { DeleteApplicationButton } from '@/components/applications/delete-application-button';
import { EditApplicationForm } from '@/components/applications/edit-application-form';
import { cardClass } from '@/components/applications/form-controls';
import { FollowUpPanel } from '@/components/applications/follow-up-panel';
import { StatusControl } from '@/components/applications/status-control';
import { PortalChip } from '@/components/common/portal-chip';
import { StatusBadge } from '@/components/common/status-badge';
import { getSessionUser } from '@/lib/auth/session';
import { STATUS_LABELS } from '@/lib/domain/status';
import { formatBytes, formatDate, formatDateTime } from '@/lib/format';
import { getApplication, type ApplicationDetail } from '@/server/services/applications';
import { isAppError } from '@/server/errors';
import { listResumes } from '@/server/services/resumes';

export const dynamic = 'force-dynamic';

type PageProps = { params: Promise<{ id: string }> };

export default async function ApplicationPage({ params }: PageProps) {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const { id } = await params;

  let application: ApplicationDetail;
  try {
    application = await getApplication(user.id, id);
  } catch (error) {
    if (isAppError(error) && error.status === 404) notFound();
    throw error;
  }

  const resumes = await listResumes(user.id);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link
        href="/app/pipeline"
        className="text-sm font-medium text-stone-600 hover:text-stone-900 hover:underline"
      >
        ← Back to pipeline
      </Link>

      <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
              {application.company}
            </h1>
            <StatusBadge status={application.status} />
            {application.stale ? (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900">
                Stale · {application.staleDays}d
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-lg text-stone-700">{application.role}</p>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-stone-600">
            <PortalChip portal={application.portal} />
            <span>Applied {formatDate(application.appliedAt)}</span>
            {application.stack ? <span>{application.stack}</span> : null}
            {application.salary ? <span>{application.salary}</span> : null}
            {application.url ? (
              <a
                href={application.url}
                target="_blank"
                rel="noreferrer noopener"
                className="font-medium text-emerald-900 underline underline-offset-2"
              >
                Job posting ↗
              </a>
            ) : null}
          </div>
        </div>

        <StatusControl
          applicationId={application.id}
          currentStatus={application.status}
          company={application.company}
          role={application.role}
        />
      </header>

      {application.notes ? (
        <section className={cardClass} aria-labelledby="notes-heading">
          <h2 id="notes-heading" className="text-base font-semibold text-stone-900">
            Notes
          </h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-stone-700">
            {application.notes}
          </p>
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <EditApplicationForm application={application} resumes={resumes} />

        <div className="space-y-6">
          <section className={cardClass} aria-labelledby="history-heading">
            <h2 id="history-heading" className="text-base font-semibold text-stone-900">
              Status history
            </h2>
            <ol className="mt-4 space-y-3" data-testid="transition-list">
              {application.transitions.map((transition) => (
                <li key={transition.id} data-testid="transition-item" className="flex gap-3">
                  <span
                    aria-hidden="true"
                    className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-700"
                  />
                  <div>
                    <p className="text-sm font-medium text-stone-800">
                      {transition.fromStatus
                        ? `${STATUS_LABELS[transition.fromStatus]} → ${STATUS_LABELS[transition.toStatus]}`
                        : `Added as ${STATUS_LABELS[transition.toStatus]}`}
                    </p>
                    <p className="text-xs text-stone-500">{formatDateTime(transition.changedAt)}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <section className={cardClass} aria-labelledby="resume-heading">
            <h2 id="resume-heading" className="text-base font-semibold text-stone-900">
              Resume used
            </h2>
            {application.resumeVersion ? (
              <div className="mt-3" data-testid="linked-resume">
                <p className="text-sm font-medium text-stone-800">{application.resumeVersion.name}</p>
                <p className="text-xs text-stone-500">
                  {application.resumeVersion.fileName} · {formatBytes(application.resumeVersion.sizeBytes)}
                </p>
                <a
                  href={`/api/resumes/${application.resumeVersion.id}/download`}
                  className="mt-2 inline-flex text-sm font-medium text-emerald-900 underline underline-offset-2"
                >
                  Download PDF
                </a>
              </div>
            ) : (
              <p className="mt-3 text-sm text-stone-600">
                No resume linked yet. Pick one in Details above.
              </p>
            )}
            <p className="mt-3 text-xs text-stone-500">
              Manage versions in{' '}
              <Link href="/app/resumes" className="font-medium text-emerald-900 underline">
                Resumes
              </Link>
              .
            </p>
          </section>

          <FollowUpPanel applicationId={application.id} followUps={application.followUps} />

          <section className={`${cardClass} border-red-200`} aria-labelledby="danger-heading">
            <h2 id="danger-heading" className="text-base font-semibold text-stone-900">
              Delete application
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-stone-500">
              Removes the application, its status history, reminders and alerts.
            </p>
            <div className="mt-3">
              <DeleteApplicationButton
                applicationId={application.id}
                company={application.company}
                role={application.role}
              />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
