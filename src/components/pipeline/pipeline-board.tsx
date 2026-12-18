'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type DragEvent } from 'react';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { PortalChip } from '@/components/common/portal-chip';
import { PORTAL_LABELS } from '@/lib/domain/portal';
import {
  APPLICATION_STATUSES,
  STATUS_LABELS,
  evaluateTransition,
  type ApplicationStatus,
} from '@/lib/domain/status';
import { cx, formatShortDate } from '@/lib/format';
import type { ApplicationSummary } from '@/server/services/applications';

type PipelineBoardProps = {
  initialApplications: ApplicationSummary[];
};

type PendingMove = {
  application: ApplicationSummary;
  toStatus: ApplicationStatus;
};

const STATUS_DOT: Record<ApplicationStatus, string> = {
  APPLIED: 'bg-stone-400',
  SCREENING: 'bg-sky-500',
  INTERVIEW: 'bg-amber-500',
  OFFER: 'bg-emerald-600',
  REJECTED: 'bg-rose-500',
};

export function PipelineBoard({ initialApplications }: PipelineBoardProps) {
  const router = useRouter();
  const [applications, setApplications] = useState(initialApplications);
  const [query, setQuery] = useState('');
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOverStatus, setDragOverStatus] = useState<ApplicationStatus | null>(null);
  const [pendingMove, setPendingMove] = useState<PendingMove | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setApplications(initialApplications);
  }, [initialApplications]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return applications;
    return applications.filter((app) =>
      [app.company, app.role, app.stack ?? '', PORTAL_LABELS[app.portal]].some((value) =>
        value.toLowerCase().includes(q),
      ),
    );
  }, [applications, query]);

  const grouped = useMemo(() => {
    const map = new Map<ApplicationStatus, ApplicationSummary[]>();
    for (const status of APPLICATION_STATUSES) map.set(status, []);
    for (const app of filtered) map.get(app.status)?.push(app);
    return map;
  }, [filtered]);

  const performMove = useCallback(
    async (application: ApplicationSummary, toStatus: ApplicationStatus, reopen: boolean) => {
      const snapshot = applications;
      const previous = application.status;

      setBusy(true);
      setError(null);
      setNotice(null);
      setApplications((current) =>
        current.map((item) =>
          item.id === application.id
            ? {
                ...item,
                status: toStatus,
                stale: false,
                lastStatusChangeAt: new Date().toISOString(),
              }
            : item,
        ),
      );

      try {
        const response = await fetch(`/api/applications/${application.id}/status`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: toStatus, ...(reopen ? { reopen: true } : {}) }),
        });
        const body = (await response.json().catch(() => null)) as
          | { application?: ApplicationSummary; error?: { message?: string } }
          | null;

        if (!response.ok || !body?.application) {
          throw new Error(body?.error?.message ?? 'Could not move the application.');
        }

        const updated = body.application;
        setApplications((current) =>
          current.map((item) => (item.id === updated.id ? { ...item, ...updated } : item)),
        );
        setNotice(
          `${application.company} moved from ${STATUS_LABELS[previous]} to ${STATUS_LABELS[toStatus]}.`,
        );
        router.refresh();
      } catch (caught) {
        setApplications(snapshot);
        setError(caught instanceof Error ? caught.message : 'Could not move the application.');
      } finally {
        setBusy(false);
      }
    },
    [applications, router],
  );

  const requestMove = useCallback(
    (application: ApplicationSummary, toStatus: ApplicationStatus) => {
      if (application.status === toStatus) return;
      const decision = evaluateTransition(application.status, toStatus);
      if (!decision.ok) {
        if (decision.code === 'REOPEN_REQUIRED') {
          setPendingMove({ application, toStatus });
          return;
        }
        setError(decision.message);
        return;
      }
      void performMove(application, toStatus, false);
    },
    [performMove],
  );

  const handleDragStart = useCallback((event: DragEvent<HTMLElement>, application: ApplicationSummary) => {
    setDraggingId(application.id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', application.id);
  }, []);

  const handleDragEnd = useCallback(() => {
    setDraggingId(null);
    setDragOverStatus(null);
  }, []);

  const handleDragOver = useCallback(
    (event: DragEvent<HTMLDivElement>, status: ApplicationStatus) => {
      if (!draggingId) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      setDragOverStatus((current) => (current === status ? current : status));
    },
    [draggingId],
  );

  const handleDrop = useCallback(
    (event: DragEvent<HTMLDivElement>, status: ApplicationStatus) => {
      event.preventDefault();
      const id = event.dataTransfer.getData('text/plain') || draggingId;
      setDraggingId(null);
      setDragOverStatus(null);
      const application = applications.find((item) => item.id === id);
      if (application) requestMove(application, status);
    },
    [applications, draggingId, requestMove],
  );

  const cancelPendingMove = useCallback(() => setPendingMove(null), []);

  const confirmPendingMove = useCallback(() => {
    if (!pendingMove) return;
    const move = pendingMove;
    setPendingMove(null);
    void performMove(move.application, move.toStatus, true);
  }, [pendingMove, performMove]);

  if (applications.length === 0) {
    return (
      <div className="mx-auto max-w-xl rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center">
        <h2 className="text-lg font-semibold text-stone-900">Your board is empty</h2>
        <p className="mt-2 text-sm leading-relaxed text-stone-600">
          Add your first application and drag it through Applied, Screening, Interview, Offer or
          Rejected. Every move is saved with a timestamp.
        </p>
        <Link
          href="/app/applications/new"
          className="mt-6 inline-flex min-h-11 items-center rounded-xl bg-emerald-900 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
        >
          Add your first application
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <label className="relative block w-full sm:max-w-xs">
          <span className="sr-only">Search applications</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search company, role or stack"
            className="h-11 w-full rounded-xl border border-stone-300 bg-white px-3 text-sm text-stone-900 outline-none placeholder:text-stone-500 focus-visible:border-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-800/30"
          />
        </label>
        <p className="text-xs text-stone-500 sm:text-right" aria-live="polite">
          {query.trim()
            ? `${filtered.length} of ${applications.length} applications`
            : `${applications.length} applications`}
        </p>
      </div>

      <div aria-live="polite" className="min-h-5 text-sm">
        {notice ? <p className="text-emerald-800">{notice}</p> : null}
        {error ? (
          <p role="alert" className="text-red-800">
            {error}
          </p>
        ) : null}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        {APPLICATION_STATUSES.map((status) => {
          const cards = grouped.get(status) ?? [];
          return (
            <section
              key={status}
              aria-labelledby={`column-title-${status}`}
              data-testid={`column-${status}`}
              className="flex min-w-0 flex-col"
            >
              <header className="flex items-center justify-between gap-2 px-1 pb-2">
                <h2
                  id={`column-title-${status}`}
                  className="flex items-center gap-2 text-sm font-semibold text-stone-800"
                >
                  <span className={cx('h-2 w-2 rounded-full', STATUS_DOT[status])} aria-hidden />
                  {STATUS_LABELS[status]}
                </h2>
                <span className="rounded-full bg-stone-200/80 px-2 py-0.5 text-xs tabular-nums text-stone-700">
                  {cards.length}
                </span>
              </header>

              <div
                data-column={status}
                onDragOver={(event) => handleDragOver(event, status)}
                onDragLeave={(event) => {
                  if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                    setDragOverStatus((current) => (current === status ? null : current));
                  }
                }}
                onDrop={(event) => handleDrop(event, status)}
                className={cx(
                  'flex min-h-[160px] flex-1 flex-col gap-3 rounded-2xl border border-dashed p-2 transition-colors',
                  dragOverStatus === status
                    ? 'border-emerald-700 bg-emerald-50/70'
                    : 'border-stone-200 bg-stone-100/70',
                )}
              >
                {cards.map((app) => (
                  <article
                    key={app.id}
                    draggable
                    onDragStart={(event) => handleDragStart(event, app)}
                    onDragEnd={handleDragEnd}
                    data-testid={`card-${app.id}`}
                    data-application-id={app.id}
                    className={cx(
                      'cursor-grab rounded-xl border border-stone-200 bg-white p-3 shadow-sm transition-shadow active:cursor-grabbing',
                      draggingId === app.id ? 'opacity-50' : 'hover:shadow-md',
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        href={`/app/applications/${app.id}`}
                        className="text-sm font-semibold text-stone-900 hover:text-emerald-900 hover:underline"
                      >
                        {app.company}
                      </Link>
                      {app.stale ? (
                        <span
                          className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900"
                          title={`No status change for ${app.staleDays} days`}
                        >
                          Stale · {app.staleDays}d
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-sm leading-snug text-stone-700">{app.role}</p>
                    {app.stack ? (
                      <p className="mt-1.5 line-clamp-2 text-xs text-stone-500">{app.stack}</p>
                    ) : null}
                    <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">
                      <PortalChip portal={app.portal} />
                      <span>Applied {formatShortDate(app.appliedAt)}</span>
                    </div>
                    {app.resumeVersionName ? (
                      <p className="mt-1 truncate text-xs text-stone-500">
                        Resume: {app.resumeVersionName}
                      </p>
                    ) : null}

                    <select
                      aria-label={`Move ${app.company} (${app.role})`}
                      value={app.status}
                      disabled={busy}
                      onChange={(event) =>
                        requestMove(app, event.target.value as ApplicationStatus)
                      }
                      className="mt-3 h-8 w-full rounded-lg border border-stone-200 bg-stone-50 px-2 text-xs text-stone-700 outline-none focus-visible:border-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-800/30"
                    >
                      {APPLICATION_STATUSES.map((option) => (
                        <option key={option} value={option}>
                          {STATUS_LABELS[option]}
                        </option>
                      ))}
                    </select>
                  </article>
                ))}
                {cards.length === 0 ? (
                  <p className="px-2 py-6 text-center text-xs text-stone-500">
                    {query.trim() ? 'No matches here.' : 'Drop a card here.'}
                  </p>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>

      <ConfirmDialog
        open={pendingMove !== null}
        title="Reopen this application?"
        description={
          pendingMove
            ? `“${pendingMove.application.company} — ${pendingMove.application.role}” is closed as ${STATUS_LABELS[pendingMove.application.status]}. Move it back to ${STATUS_LABELS[pendingMove.toStatus]}?`
            : ''
        }
        confirmLabel="Reopen application"
        pending={busy}
        onCancel={cancelPendingMove}
        onConfirm={confirmPendingMove}
      />
    </div>
  );
}