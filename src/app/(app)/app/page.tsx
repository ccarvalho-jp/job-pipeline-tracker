import { redirect } from 'next/navigation';

import { DashboardView } from '@/components/dashboard/dashboard-view';
import { getSessionUser } from '@/lib/auth/session';
import { getDashboardData } from '@/server/services/metrics';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect('/login');

  const data = await getDashboardData(user.id);

  return <DashboardView data={data} />;
}