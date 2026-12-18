import { redirect } from 'next/navigation';

import { AppShell } from '@/components/app-shell';
import { getSessionUser } from '@/lib/auth/session';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();

  if (!user) {
    redirect('/login');
  }

  const userName = user.name?.trim() || user.email?.split('@')[0] || 'Your account';

  return <AppShell userName={userName}>{children}</AppShell>;
}