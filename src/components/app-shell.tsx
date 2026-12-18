'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { FileText, Kanban, LayoutDashboard } from 'lucide-react';

import { LogoutButton } from '@/components/auth/logout-button';
import { Wordmark } from '@/components/ui/brand';
import { containerClass } from '@/components/ui/container';
import { cx } from '@/components/ui/cx';

const NAV_ITEMS = [
  { href: '/app', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/app/pipeline', label: 'Pipeline', icon: Kanban },
  { href: '/app/resumes', label: 'Resumes', icon: FileText },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === '/app') return pathname === '/app';
  return pathname === href || pathname.startsWith(`${href}/`);
}

function UserBadge({ userName }: { userName: string }) {
  const initial = userName.trim().charAt(0).toUpperCase() || 'A';

  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden="true"
        className="grid size-9 shrink-0 place-items-center rounded-full bg-pine-soft font-mono text-[12px] font-semibold text-pine"
      >
        {initial}
      </span>
      <span className="max-w-[11rem] truncate text-[13.5px] font-semibold text-ink">{userName}</span>
    </span>
  );
}

/**
 * Shell for the signed-in app: sticky top bar with the wordmark, primary
 * navigation (active route highlighted with usePathname), the account name
 * and Sign out. `children` render inside the shared 1240px container.
 */
export function AppShell({ userName, children }: { userName: string; children: React.ReactNode }) {
  const pathname = usePathname() ?? '/app';

  return (
    <div className="flex min-h-dvh flex-col bg-paper">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-line bg-paper">
        <div
          className={cx(
            containerClass,
            'flex flex-wrap items-center gap-x-6 md:h-[4.25rem] md:flex-nowrap',
          )}
        >
          <div className="flex h-14 flex-1 items-center justify-between gap-4 md:flex-none">
            <Wordmark href="/app" />
            <div className="flex items-center gap-2 md:hidden">
              <span
                aria-hidden="true"
                className="grid size-9 place-items-center rounded-full bg-pine-soft font-mono text-[12px] font-semibold text-pine"
              >
                {userName.trim().charAt(0).toUpperCase() || 'A'}
              </span>
              <LogoutButton />
            </div>
          </div>

          <nav
            aria-label="Primary"
            className="order-last -mx-1 flex w-full items-center gap-1 overflow-x-auto border-t border-line/70 py-2 md:order-none md:mx-0 md:w-auto md:flex-1 md:border-t-0 md:py-0"
          >
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={cx(
                    'inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 text-[13.5px] font-semibold transition-colors duration-150',
                    active
                      ? 'bg-pine text-paper shadow-[0_8px_18px_-12px_rgba(19,53,40,0.9)]'
                      : 'text-ink-soft hover:bg-paper-deep/70 hover:text-ink',
                  )}
                >
                  <Icon aria-hidden="true" className="size-4" strokeWidth={2} />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <UserBadge userName={userName} />
            <span aria-hidden="true" className="h-5 w-px bg-line" />
            <LogoutButton />
          </div>
        </div>
      </header>

      <main
        id="main"
        tabIndex={-1}
        className={cx(containerClass, 'flex-1 py-8 outline-none sm:py-10 lg:py-12')}
      >
        {children}
      </main>

      <footer className="border-t border-line/80">
        <div
          className={cx(
            containerClass,
            'flex flex-col gap-1 py-5 text-[11.5px] text-ink-muted sm:flex-row sm:items-center sm:justify-between',
          )}
        >
          <p>Job Pipeline Tracker · your applications are private to your account.</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.14em]">Application desk</p>
        </div>
      </footer>
    </div>
  );
}