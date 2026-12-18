import Link from 'next/link';
import { redirect } from 'next/navigation';

import { PipelineBoard } from '@/components/pipeline/pipeline-board';
import { getSessionUser } from '@/lib/auth/session';
import { listApplications } from '@/server/services/applications';

export const dynamic = 'force-dynamic';

export default async function PipelinePage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const applications = await listApplications(user.id);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-stone-900 sm:text-3xl">
            Pipeline
          </h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-stone-600">
            Drag a card between columns — or use the select on each card. Every move is saved with
            a timestamp.
          </p>
        </div>
        <Link
          href="/app/applications/new"
          className="inline-flex min-h-11 items-center rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
        >
          New application
        </Link>
      </header>

      <PipelineBoard initialApplications={applications} />
    </div>
  );
}