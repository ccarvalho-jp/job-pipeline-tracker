import Link from 'next/link';
import { redirect } from 'next/navigation';

import { ApplicationForm } from '@/components/applications/application-form';
import { getSessionUser } from '@/lib/auth/session';
import { toDateInputValue } from '@/lib/format';
import { listResumes } from '@/server/services/resumes';

export const dynamic = 'force-dynamic';

export default async function NewApplicationPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const resumes = await listResumes(user.id);
  const today = toDateInputValue(new Date());

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <Link
          href="/app/pipeline"
          className="text-sm font-medium text-stone-600 hover:text-stone-900 hover:underline"
        >
          ← Back to pipeline
        </Link>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
          New application
        </h1>
        <p className="mt-1 text-sm leading-relaxed text-stone-600">
          Paste a job link to fill in company and role, or type everything yourself.
        </p>
      </div>

      <ApplicationForm resumes={resumes} today={today} />
    </div>
  );
}