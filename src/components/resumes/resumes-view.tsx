'use client';

import { useRouter } from 'next/navigation';
import { useRef, useState, type FormEvent } from 'react';

import {
  cardClass,
  dangerSmallButtonClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  smallButtonClass,
} from '@/components/applications/form-controls';
import { ConfirmDialog } from '@/components/common/confirm-dialog';
import { MAX_RESUME_BYTES } from '@/lib/domain/pdf';
import { formatBytes, formatDate } from '@/lib/format';
import type { ResumeSummary } from '@/server/services/resumes';

type ResumesViewProps = {
  initialResumes: ResumeSummary[];
};

export function ResumesView({ initialResumes }: ResumesViewProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [resumes, setResumes] = useState(initialResumes);
  const [name, setName] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [pendingDelete, setPendingDelete] = useState<ResumeSummary | null>(null);
  const [deleting, setDeleting] = useState(false);

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setMessage('');

    if (!name.trim()) {
      setError('Give this version a name.');
      return;
    }
    if (!file) {
      setError('Choose a PDF file to upload.');
      return;
    }
    if (file.size > MAX_RESUME_BYTES) {
      setError('PDF files must be 5 MB or smaller.');
      return;
    }
    if (file.type && file.type !== 'application/pdf') {
      setError('Only PDF files are accepted.');
      return;
    }

    setUploading(true);
    try {
      const form = new FormData();
      form.set('name', name.trim());
      form.set('file', file);

      const response = await fetch('/api/resumes', { method: 'POST', body: form });
      const body = (await response.json().catch(() => null)) as
        | { resume?: ResumeSummary; error?: { message?: string } }
        | null;

      if (!response.ok || !body?.resume) {
        throw new Error(body?.error?.message ?? 'Could not upload the resume.');
      }

      setResumes((current) => [body.resume as ResumeSummary, ...current]);
      setMessage(`Uploaded “${body.resume.name}”.`);
      setName('');
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not upload the resume.');
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete() {
    if (!pendingDelete) return;
    const resume = pendingDelete;
    setDeleting(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/resumes/${resume.id}`, { method: 'DELETE' });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(body?.error?.message ?? 'Could not delete the resume.');
      }
      setResumes((current) => current.filter((item) => item.id !== resume.id));
      setMessage(`Deleted “${resume.name}”. Applications that used it now show no resume.`);
      setPendingDelete(null);
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not delete the resume.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className={cardClass} aria-labelledby="upload-heading">
        <h2 id="upload-heading" className="text-base font-semibold text-stone-900">
          Upload a version
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-stone-600">
          Keep one file per version you actually send. Link the version used on each application.
        </p>

        <form onSubmit={handleUpload} className="mt-4 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="resume-name" className={labelClass}>
                Version name
              </label>
              <input
                id="resume-name"
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Backend Engineer — v2"
                className={`${inputClass} mt-1.5`}
              />
            </div>
            <div>
              <label htmlFor="resume-file" className={labelClass}>
                PDF file
              </label>
              <input
                ref={fileInputRef}
                id="resume-file"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                className="mt-1.5 block w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-700 file:mr-3 file:rounded-lg file:border-0 file:bg-stone-100 file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-stone-800"
              />
              <p className="mt-1.5 text-xs text-stone-500">PDF only, up to 5 MB.</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" disabled={uploading} className={primaryButtonClass}>
              {uploading ? 'Uploading…' : 'Upload PDF'}
            </button>
            <span role="status" aria-live="polite" className="text-sm text-emerald-800">
              {message}
            </span>
            {error ? (
              <span role="alert" className="text-sm text-red-700">
                {error}
              </span>
            ) : null}
          </div>
        </form>
      </section>

      <section className={cardClass} aria-labelledby="versions-heading">
        <h2 id="versions-heading" className="text-base font-semibold text-stone-900">
          Versions
        </h2>

        {resumes.length === 0 ? (
          <p className="mt-3 text-sm text-stone-600">
            No resume versions yet. Upload your first PDF above.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-stone-100" data-testid="resume-list">
            {resumes.map((resume) => (
              <li
                key={resume.id}
                data-testid="resume-item"
                className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-stone-900">{resume.name}</p>
                  <p className="mt-0.5 text-xs text-stone-500">
                    {resume.fileName} · {formatBytes(resume.sizeBytes)} · uploaded{' '}
                    {formatDate(resume.createdAt)}
                  </p>
                  <p className="mt-1 text-xs text-stone-600">
                    {resume.usageCount === 0
                      ? 'Not linked to any application yet'
                      : `Used in ${resume.usageCount} application${resume.usageCount === 1 ? '' : 's'}`}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap gap-2">
                  <a href={`/api/resumes/${resume.id}/download`} className={smallButtonClass}>
                    Download PDF
                  </a>
                  <button
                    type="button"
                    onClick={() => setPendingDelete(resume)}
                    className={dangerSmallButtonClass}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="Delete this resume version?"
        description={
          pendingDelete
            ? `“${pendingDelete.name}” will be removed. Applications that used it stay, but their resume link becomes empty.`
            : ''
        }
        confirmLabel="Delete resume"
        destructive
        pending={deleting}
        onCancel={() => setPendingDelete(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}