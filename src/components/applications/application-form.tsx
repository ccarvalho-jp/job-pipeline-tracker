'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import {
  cardClass,
  inputClass,
  labelClass,
  primaryButtonClass,
  secondaryButtonClass,
  selectClass,
  textareaClass,
} from '@/components/applications/form-controls';
import { PORTALS, PORTAL_LABELS, type Portal } from '@/lib/domain/portal';
import { APPLICATION_STATUSES, STATUS_LABELS, type ApplicationStatus } from '@/lib/domain/status';
import { toDateInputValue } from '@/lib/format';
import type { ResumeSummary } from '@/server/services/resumes';

type ApplicationFormProps = {
  resumes: ResumeSummary[];
  today: string;
};

type ImportResult =
  | { ok: true; role: string; company: string; portal: Portal; pageTitle: string; sourceUrl: string }
  | { ok: false; code: string; message: string };

export function ApplicationForm({ resumes, today }: ApplicationFormProps) {
  const router = useRouter();

  const [url, setUrl] = useState('');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [portal, setPortal] = useState<Portal>('OTHER');
  const [stack, setStack] = useState('');
  const [salary, setSalary] = useState('');
  const [appliedAt, setAppliedAt] = useState(today);
  const [status, setStatus] = useState<ApplicationStatus>('APPLIED');
  const [resumeVersionId, setResumeVersionId] = useState('');
  const [notes, setNotes] = useState('');

  const [autofilling, setAutofilling] = useState(false);
  const [autofillMessage, setAutofillMessage] = useState<{ tone: 'ok' | 'error'; text: string } | null>(
    null,
  );
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  async function handleAutofill() {
    if (!url.trim()) {
      setAutofillMessage({ tone: 'error', text: 'Paste the job URL first.' });
      return;
    }
    setAutofilling(true);
    setAutofillMessage(null);
    try {
      const response = await fetch('/api/import/url', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: url.trim() }),
      });
      const body = (await response.json().catch(() => null)) as
        | ImportResult
        | { error?: { message?: string } }
        | null;

      if (!response.ok) {
        setAutofillMessage({
          tone: 'error',
          text: `${(body as { error?: { message?: string } } | null)?.error?.message ?? 'We could not read that link.'} Fill in the details manually.`,
        });
        return;
      }

      const result = body as ImportResult;
      if (result.ok) {
        if (result.company) setCompany(result.company);
        if (result.role) setRole(result.role);
        setPortal(result.portal);
        setAutofillMessage({
          tone: 'ok',
          text: 'Filled from the page title. Review before saving.',
        });
      } else {
        setAutofillMessage({
          tone: 'error',
          text: `${result.message} Fill in the details manually.`,
        });
      }
    } catch {
      setAutofillMessage({
        tone: 'error',
        text: 'We could not read that link. Fill in the details manually.',
      });
    } finally {
      setAutofilling(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setFormError('');

    try {
      const response = await fetch('/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company,
          role,
          portal,
          url,
          stack,
          salary,
          appliedAt,
          status,
          notes,
          resumeVersionId: resumeVersionId || null,
        }),
      });
      const body = (await response.json().catch(() => null)) as
        | { error?: { message?: string } }
        | null;

      if (!response.ok) {
        setFormError(body?.error?.message ?? 'Could not save the application. Try again.');
        return;
      }

      router.push('/app/pipeline');
      router.refresh();
    } catch {
      setFormError('Could not save the application. Check your connection and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate={false}>
      <section className={cardClass} aria-labelledby="url-import-heading">
        <h2 id="url-import-heading" className="text-base font-semibold text-stone-900">
          Paste the job link
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-stone-600">
          We read the page title to fill in company and role. No login, no scraping — if it does
          not work, just type the details below.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label htmlFor="application-url" className={labelClass}>
              Job URL
            </label>
            <input
              id="application-url"
              name="url"
              type="url"
              inputMode="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://www.linkedin.com/jobs/view/…"
              className={`${inputClass} mt-1.5`}
            />
          </div>
          <button
            type="button"
            onClick={handleAutofill}
            disabled={autofilling}
            className={`${secondaryButtonClass} mt-1.5 shrink-0 self-end sm:mt-7`}
          >
            {autofilling ? 'Reading page…' : 'Autofill from URL'}
          </button>
        </div>
        <p
          role="status"
          aria-live="polite"
          className={`mt-2 min-h-5 text-sm ${
            autofillMessage?.tone === 'error' ? 'text-amber-900' : 'text-emerald-800'
          }`}
        >
          {autofillMessage?.text ?? ''}
        </p>
      </section>

      <section className={cardClass} aria-labelledby="details-heading">
        <h2 id="details-heading" className="text-base font-semibold text-stone-900">
          Application details
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="application-company" className={labelClass}>
              Company
            </label>
            <input
              id="application-company"
              name="company"
              required
              maxLength={120}
              value={company}
              onChange={(event) => setCompany(event.target.value)}
              className={`${inputClass} mt-1.5`}
            />
          </div>
          <div>
            <label htmlFor="application-role" className={labelClass}>
              Role
            </label>
            <input
              id="application-role"
              name="role"
              required
              maxLength={140}
              value={role}
              onChange={(event) => setRole(event.target.value)}
              className={`${inputClass} mt-1.5`}
            />
          </div>

          <div>
            <label htmlFor="application-portal" className={labelClass}>
              Portal
            </label>
            <select
              id="application-portal"
              name="portal"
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
            <label htmlFor="application-applied-at" className={labelClass}>
              Applied date
            </label>
            <input
              id="application-applied-at"
              name="appliedAt"
              type="date"
              required
              value={appliedAt}
              onChange={(event) => setAppliedAt(event.target.value)}
              className={`${inputClass} mt-1.5`}
            />
          </div>

          <div>
            <label htmlFor="application-stack" className={labelClass}>
              Stack
            </label>
            <input
              id="application-stack"
              name="stack"
              maxLength={300}
              value={stack}
              onChange={(event) => setStack(event.target.value)}
              placeholder="TypeScript, Node.js, PostgreSQL"
              className={`${inputClass} mt-1.5`}
            />
          </div>
          <div>
            <label htmlFor="application-salary" className={labelClass}>
              Salary
            </label>
            <input
              id="application-salary"
              name="salary"
              maxLength={80}
              value={salary}
              onChange={(event) => setSalary(event.target.value)}
              placeholder="Optional — e.g. R$ 12.000 / month"
              className={`${inputClass} mt-1.5`}
            />
          </div>

          <div>
            <label htmlFor="application-status" className={labelClass}>
              Status
            </label>
            <select
              id="application-status"
              name="status"
              value={status}
              onChange={(event) => setStatus(event.target.value as ApplicationStatus)}
              className={`${selectClass} mt-1.5`}
            >
              {APPLICATION_STATUSES.map((option) => (
                <option key={option} value={option}>
                  {STATUS_LABELS[option]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="application-resume" className={labelClass}>
              Resume version
            </label>
            <select
              id="application-resume"
              name="resumeVersionId"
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
                No resume versions yet.{' '}
                <Link href="/app/resumes" className="font-medium text-emerald-900 underline">
                  Upload one in Resumes
                </Link>
                .
              </p>
            ) : null}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="application-notes" className={labelClass}>
              Notes
            </label>
            <textarea
              id="application-notes"
              name="notes"
              maxLength={5000}
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Recruiter name, referral, interview prep, next steps…"
              className={`${textareaClass} mt-1.5`}
            />
          </div>
        </div>

        <p role="alert" aria-live="assertive" className="mt-4 min-h-5 text-sm text-red-800">
          {formError}
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className={primaryButtonClass}>
            {saving ? 'Saving…' : 'Add application'}
          </button>
          <Link href="/app/pipeline" className={secondaryButtonClass}>
            Cancel
          </Link>
        </div>
      </section>
    </form>
  );
}