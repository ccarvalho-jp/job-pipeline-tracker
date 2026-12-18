'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { secondaryButtonClass } from '@/components/applications/form-controls';

type RefreshResponse = {
  run?: {
    generated: number;
    resolved: number;
    email: { configured: boolean; sent: number; failed: number };
  };
  error?: { message?: string };
};

export function RefreshAlertsButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleClick() {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/alerts/refresh', { method: 'POST' });
      const body = (await response.json().catch(() => null)) as RefreshResponse | null;
      const run = body?.run;

      if (!response.ok || !run) {
        throw new Error(body?.error?.message ?? 'Could not check for alerts.');
      }

      const parts = [`${run.generated} new`];
      if (run.resolved > 0) parts.push(`${run.resolved} resolved`);
      let text = `Checked: ${parts.join(', ')}.`;
      if (run.email.configured) {
        if (run.email.failed > 0) {
          text += ` Email failed for ${run.email.failed} digest${run.email.failed === 1 ? '' : 's'}.`;
        } else if (run.email.sent > 0) {
          text += ' Digest sent to your email.';
        }
      } else {
        text += ' Email is not configured, so alerts stay on this dashboard.';
      }
      setMessage(text);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not check for alerts.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-start gap-1.5 sm:items-end">
      <button
        type="button"
        onClick={handleClick}
        disabled={busy}
        className={`${secondaryButtonClass} min-h-9 px-3 py-1.5 text-xs`}
      >
        {busy ? 'Checking…' : 'Check now'}
      </button>
      <span role="status" aria-live="polite" className="text-xs text-stone-600">
        {message}
      </span>
      {error ? (
        <span role="alert" className="text-xs text-red-700">
          {error}
        </span>
      ) : null}
    </div>
  );
}
