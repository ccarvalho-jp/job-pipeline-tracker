import { redirect } from 'next/navigation';

import { ResumesView } from '@/components/resumes/resumes-view';
import { getSessionUser } from '@/lib/auth/session';
import { listResumes } from '@/server/services/resumes';

export const dynamic = 'force-dynamic';

export default async function ResumesPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const resumes = await listResumes(user.id);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">Resumes</h1>
        <p className="mt-1 text-sm leading-relaxed text-stone-600">
          Upload the PDF versions you send, then link the right one to each application.
        </p>
      </header>

      <ResumesView initialResumes={resumes} />
    </div>
  );
}