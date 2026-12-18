'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import {
  cardClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  selectClass,
  textareaClass,
} from '@/components/applications/form-controls';
import { PORTALS, PORTAL_LABELS, type Portal } from '@/lib/domain/portal';
import type { ApplicationDetail } from '@/server/services/applications';
import type { ResumeSummary } from '@/server/services/resumes';

type EditApplicationFormProps = {
  application: ApplicationDetail;
  resumes: ResumeSummary[];
};

export function EditApplicationForm({ application, resumes }: EditApplicationFormProps) {
  const router = useRouter();

  const [company, setCompany] = useState(application.company);
  const [role, setRole] = useState(application.role);
  const [portal, setPortal] = useState<Portal>(application.portal);
  const [url, setUrl] = useState(application.url ?? '');
  const [stack, setStack] = useState(application.stack ?? '');
  const [salary, setSalary] = useState(application.salary ?? '');
  const [appliedAt, setAppliedAt] = useState(application.appliedAt);
  const [resumeVersionId, setResumeVersionId] = useState(application.resumeVersionId ?? '');
  const [notes, setNotes] = useState(application.notes ?? '');

  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setNotice('');
    setError('');

    try {
      const response = await fetch(`/api/applications/${application.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company,
          role,
          portal,
          url,
          stack,
          salary,
          appliedAt,
          notes,
          resumeVersionId: resumeVersionId || null,
        }),
      });
      const body = (await response.json().catch(() => null)) as { error?: { message?: string } } | null;

      if (!response.ok) {
        throw new Error(body?.error?.message ?? 'Could not save the changes.');
      }

      setNotice('Saved.');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Could not save the changes.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className={cardClass} aria-labelledby="edit-heading">
      <h2 id="edit-heading" className="text-base font-semibold text-stone-900">
        Details
      </h2>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4" noValidate={false}>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-company" className={labelClass}>
              Company
            </label>
            <input
              id="edit-company"
              required
              maxLength={120}
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              className={`${inputClass} mt-1.5`}
            />
          </div>
          <div>
            <label htmlFor="edit-role" className={labelClass}>
              Role
            </label>
            <input
              id="edit-role"
              required
              maxLength={140}
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className={`${inputClass} mt-1.5`}
            />
          </div>

          <div>
            <label htmlFor="edit-portal" className={labelClass}>
              Portal
            </label>
            <select
              id="edit-portal"
              value={portal}
              onChange={(event) => setPortal(event.target.value as Portal)}
              className={`${selectClass} mt-1.5`}
            >
              {PORTALS.map((option) => (
                <option key={option} value={option}>
                  {PORTAL_LABELS[option]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="edit-applied-at" className={labelClass}>
              Applied date
            </label>
            <input
              id="edit-applied-at"
              type="date"
              required
              value={appliedAt}
              onChange={(event) => setAppliedAt(event.target.value)}
              className={`${inputClass} mt-1.5`}
            />
          </div>

          <div>
            <label htmlFor="edit-stack" className={labelClass}>
              Stack
            </label>
            <input
              id="edit-stack"
              maxLength={300}
              value={stack}
              onChange={(event) => setStack(event.target.value)}
              className={`${inputClass} mt-1.5`}
            />
          </div>
          <div>
            <label htmlFor="edit-salary" className={labelClass}>
              Salary
            </label>
            <input
              id="edit-salary"
              maxLength={80}
              value={salary}
              onChange={(event) => setSalary(event.target.value)}
              placeholder="Optional"
              className={`${inputClass} mt-1.5`}
            />
          </div>

          <div>
            <label htmlFor="edit-url" className={labelClass}>
              Job URL
            </label>
            <input
              id="edit-url"
              type="url"
              maxLength={2048}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="Optional"
              className={`${inputClass} mt-1.5`}
            />
          </div>
          <div>
            <label htmlFor="edit-resume" className={labelClass}>
              Resume version
            </label>
            <select
              id="edit-resume"
              value={resumeVersionId}
              onChange={(event) => setResumeVersionId(event.target.value)}
              className={`${selectClass} mt-1.5`}
            >
              <option value="">None</option>
              {resumes.map((resume) => (
                <option key={resume.id} value={resume.id}>
                  {resume.name}
                </option>
              ))}
            </select>
            {resumes.length === 0 ? (
              <p className="mt-1.5 text-xs text-stone-500">
                <Link href="/app/resumes" className="font-medium text-emerald-900 underline">
                  Upload a resume version
                </Link>{' '}
                to link it here.
              </p>
            ) : null}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="edit-notes" className={labelClass}>
              Notes
            </label>
            <textarea
              id="edit-notes"
              maxLength={5000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              className={`${textareaClass} mt-1.5`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className={primaryButtonClass}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
          <span role="status" aria-live="polite" className="text-sm text-emerald-800">
            {notice}
          </span>
          {error ? (
            <span role="alert" className="text-sm text-red-700">
              {error}
            </span>
          ) : null}
        </div>
      </form>
    </section>
  );
}