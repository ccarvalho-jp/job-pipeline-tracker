'use client';

import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import {
  cardClass,
  dangerSmallButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  smallButtonClass,
} from '@/components/applications/form-controls';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { formatDateTime, toDateInputValue } from '@/lib/format';
import type { FollowUpItem } from '@/server/services/applications';

type FollowUpPanelProps = {
  applicationId: string;
  followUps: FollowUpItem[];
};

export function FollowUpPanel({ applicationId, followUps }: FollowUpPanelProps) {
  const router = useRouter();
  const [dueDate, setDueDate] = useState('');
  const [dueTime, setDueTime] = useState('09:00');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<FollowUpItem | null>(null);
  const [now] = useState(() => Date.now());

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!dueDate || !dueTime) {
      setError('Pick a date and a time for the reminder.');
      return;
    }

    const dueAt = new Date(`${dueDate}T${dueTime}:00.000Z`);
    if (Number.isNaN(dueAt.getTime())) {
      setError('Pick a valid date and time.');
      return;
    }

    setBusy(true);
    try {
      const response = await fetch(`/api/applications/${applicationId}/follow-ups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ dueAt: dueAt.toISOString(), note }),
      });
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        throw new Error(body?.error?.message ?? 'Could not schedule the follow-up.');
      }
      setMessage(`Follow-up scheduled for ${formatDateTime(dueAt)}.`);
      setNote('');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not schedule the follow-up.');
    } finally {
      setBusy(false);
    }
  }

  async function setDone(followUp: FollowUpItem, done: boolean) {
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/follow-ups/${followUp.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ done }),
      });
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!response.ok) {
        throw new Error(body?.error?.message ?? 'Could not update the follow-up.');
      }
      setMessage(done ? 'Follow-up marked as done.' : 'Follow-up reopened.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not update the follow-up.');
    }
  }

  async function remove(followUp: FollowUpItem) {
    setPendingDelete(null);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/follow-ups/${followUp.id}`, { method: 'DELETE' });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(body?.error?.message ?? 'Could not delete the follow-up.');
      }
      setMessage('Follow-up deleted.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete the follow-up.');
    }
  }

  return (
    <section className={cardClass} aria-labelledby="follow-ups-heading">
      <h2 id="follow-ups-heading" className="text-base font-semibold text-stone-900">
        Follow-ups
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-stone-500">
        Reminders show up in the dashboard alerts when they are due. Times are UTC.
      </p>

      {followUps.length === 0 ? (
        <p className="mt-3 text-sm text-stone-600">No follow-ups scheduled yet.</p>
      ) : (
        <ul className="mt-4 space-y-3" data-testid="follow-up-list">
          {followUps.map((followUp) => {
            const overdue = !followUp.doneAt && new Date(followUp.dueAt).getTime() <= now;
            return (
              <li
                key={followUp.id}
                data-testid="follow-up-item"
                className="rounded-xl border border-stone-200 bg-stone-50/70 p-3.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium text-stone-900">
                      {formatDateTime(followUp.dueAt)}
                    </p>
                    {followUp.note ? <p className="text-xs text-stone-600">{followUp.note}</p> : null}
                  </div>
                  <span
                    className={
                      followUp.doneAt
                        ? 'rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-900'
                        : overdue
                          ? 'rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900'
                          : 'rounded-full border border-stone-200 bg-white px-2 py-0.5 text-[11px] font-medium text-stone-600'
                    }
                  >
                    {followUp.doneAt ? 'Done' : overdue ? 'Due' : 'Upcoming'}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void setDone(followUp, !followUp.doneAt)}
                    className={smallButtonClass}
                  >
                    {followUp.doneAt ? 'Mark as not done' : 'Mark done'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(followUp)}
                    className={dangerSmallButtonClass}
                  >
                    Delete
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <form onSubmit={handleSubmit} className="mt-5 border-t border-stone-200 pt-4">
        <h3 className="text-sm font-semibold text-stone-800">Schedule a reminder</h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="follow-up-date" className={labelClass}>
              Follow-up date
            </label>
            <input
              id="follow-up-date"
              type="date"
              value={dueDate}
              onFocus={() => {
                if (!dueDate) setDueDate(toDateInputValue(new Date(Date.now() + 86_400_000)));
              }}
              onChange={(event) => setDueDate(event.target.value)}
              className={`${inputClass} mt-1.5`}
            />
          </div>
          <div>
            <label htmlFor="follow-up-time" className={labelClass}>
              Follow-up time (UTC)
            </label>
            <input
              id="follow-up-time"
              type="time"
              value={dueTime}
              onChange={(event) => setDueTime(event.target.value)}
              className={`${inputClass} mt-1.5`}
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="follow-up-note" className={labelClass}>
              Follow-up note
            </label>
            <input
              id="follow-up-note"
              maxLength={300}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Optional — e.g. ask about next steps"
              className={`${inputClass} mt-1.5`}
            />
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={busy} className={primaryButtonClass}>
            {busy ? 'Scheduling…' : 'Schedule follow-up'}
          </button>
          <span role="status" aria-live="polite" className="text-xs text-emerald-800">
            {message}
          </span>
          {error ? (
            <span role="alert" className="text-xs text-red-700">
              {error}
            </span>
          ) : null}
        </div>
      </form>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this follow-up?"
        description={
          pendingDelete
            ? `The reminder for ${formatDateTime(pendingDelete.dueAt)} will be removed, along with its alert.`
            : ''
        }
        confirmLabel="Delete follow-up"
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (!pendingDelete) return;
          void remove(pendingDelete);
        }}
      />
    </section>
  );
}
