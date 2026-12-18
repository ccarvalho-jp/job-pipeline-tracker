'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { ConfirmDialog } from '@/components/common/confirm-dialog';

type DeleteApplicationButtonProps = {
  applicationId: string;
  company: string;
  role: string;
};

export function DeleteApplicationButton({ applicationId, company, role }: DeleteApplicationButtonProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleDelete() {
    setBusy(true);
    setError('');
    try {
      const response = await fetch(`/api/applications/${applicationId}`, { method: 'DELETE' });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(body?.error?.message ?? 'Could not delete the application.');
      }
      setOpen(false);
      router.push('/app/pipeline');
      router.refresh();
    } catch (caught) {
      setBusy(false);
      setError(caught instanceof Error ? caught.message : 'Could not delete the application.');
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex min-h-10 items-center rounded-xl border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-800 transition-colors hover:bg-red-50"
      >
        Delete application
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}

      <ConfirmDialog
        open={open}
        title="Delete this application?"
        description={`“${company} — ${role}” and its status history, reminders and alerts will be permanently removed. This cannot be undone.`}
        confirmLabel="Delete permanently"
        destructive
        pending={busy}
        onCancel={() => setOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}