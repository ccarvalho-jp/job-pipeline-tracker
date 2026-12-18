'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { labelClass, primaryButtonClass, selectClass } from '@/components/applications/form-controls';
import {
  APPLICATION_STATUSES,
  STATUS_LABELS,
  evaluateTransition,
  isTerminalStatus,
  type ApplicationStatus,
} from '@/lib/domain/status';

type StatusControlProps = {
  applicationId: string;
  currentStatus: ApplicationStatus;
  company: string;
  role: string;
};

export function StatusControl({ applicationId, currentStatus, company, role }: StatusControlProps) {
  const router = useRouter();
  const [target, setTarget] = useState<ApplicationStatus>(currentStatus);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [pendingReopen, setPendingReopen] = useState<ApplicationStatus | null>(null);

  useEffect(() => {
    setTarget(currentStatus);
  }, [currentStatus]);

  async function move(toStatus: ApplicationStatus, reopen: boolean) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const response = await fetch(`/api/applications/${applicationId}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: toStatus, ...(reopen ? { reopen: true } : {}) }),
      });
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        throw new Error(body?.error?.message ?? 'Could not change the status.');
      }
      setNotice(`Moved to ${STATUS_LABELS[toStatus]}.`);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not change the status.');
    } finally {
      setBusy(false);
    }
  }

  function handleSubmit() {
    if (target === currentStatus) {
      setError(`This application is already in ${STATUS_LABELS[target]}.`);
      return;
    }
    const decision = evaluateTransition(currentStatus, target);
    if (!decision.ok) {
      if (decision.code === 'REOPEN_REQUIRED') {
        setPendingReopen(target);
        return;
      }
      setError(decision.message);
      return;
    }
    void move(target, false);
  }

  return (
    <div className="w-full max-w-xs rounded-2xl border border-stone-200 bg-white p-4">
      <label htmlFor="status-target" className={labelClass}>
        Move to status
      </label>
      <div className="mt-1.5 flex gap-2">
        <select
          id="status-target"
          value={target}
          onChange={(event) => setTarget(event.target.value as ApplicationStatus)}
          className={`${selectClass} flex-1`}
        >
          {APPLICATION_STATUSES.map((status) => (
            <option key={status} value={status}>
              {STATUS_LABELS[status]}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={handleSubmit}
          disabled={busy}
          className={`${primaryButtonClass} shrink-0 px-3.5 text-xs`}
        >
          {busy ? 'Saving…' : 'Update status'}
        </button>
      </div>

      {isTerminalStatus(currentStatus) ? (
        <p className="mt-2 text-xs leading-relaxed text-stone-500">
          {STATUS_LABELS[currentStatus]} is final — moving back to an active stage reopens the
          application.
        </p>
      ) : null}

      <p role="status" aria-live="polite" className="mt-1 min-h-4 text-xs text-emerald-800">
        {notice}
      </p>
      {error ? (
        <p role="alert" className="mt-1 text-xs text-red-700">
          {error}
        </p>
      ) : null}

      <ConfirmDialog
        open={pendingReopen !== null}
        title="Reopen this application?"
        description={
          pendingReopen
            ? `“${company} — ${role}” is closed as ${STATUS_LABELS[currentStatus]}. Move it back to ${STATUS_LABELS[pendingReopen]}?`
            : ''
        }
        confirmLabel="Reopen application"
        pending={busy}
        onCancel={() => setPendingReopen(null)}
        onConfirm={() => {
          if (!pendingReopen) return;
          const to = pendingReopen;
          setPendingReopen(null);
          void move(to, true);
        }}
      />
    </div>
  );
}