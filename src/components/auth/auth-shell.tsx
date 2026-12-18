import Link from 'next/link';
import type { ReactNode } from 'react';

import { StageList } from '@/components/ui/stage-rail';
import { Wordmark } from '@/components/ui/brand';

/**
 * Split editorial layout for the public auth pages: a pine statement panel
 * on the left, the form on warm paper to the right. On small screens the
 * pine panel collapses to a compact brand band.
 */
export function AuthShell({
  aside,
  topAction,
  children,
}: {
  aside: { eyebrow: string; title: ReactNode; note: string };
  topAction: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="grid min-h-dvh bg-paper lg:grid-cols-[minmax(0,0.87fr)_minmax(0,1.13fr)]">
      <a href="#main" className="skip-link">
        Skip to content
      </a>

      <aside className="texture-grain relative isolate overflow-hidden bg-pine px-5 py-4 text-paper [--focus-ring:var(--color-paper)] sm:px-8 sm:py-6 lg:flex lg:flex-col lg:justify-between lg:px-12 lg:py-10 xl:px-16">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(120%_90%_at_0%_0%,rgba(96,152,126,0.32)_0%,rgba(29,75,58,0)_58%)]"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-44 -right-36 size-[30rem] rounded-full border border-paper/10"
        />
        <div
          aria-hidden="true"
          className="absolute -bottom-24 -right-16 size-[19rem] rounded-full border border-paper/[0.07]"
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <Wordmark href="/" tone="paper" />
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-full px-3 text-[13px] font-medium text-paper/75 transition-colors duration-150 hover:text-paper lg:hidden"
          >
            Back to home
          </Link>
        </div>

        <div className="relative z-10 mt-10 hidden lg:mt-14 lg:block">
          <p className="eyebrow text-paper/65">{aside.eyebrow}</p>
          <p className="mt-4 max-w-[25rem] font-display text-[2.3rem] font-semibold leading-[1.05] tracking-[-0.02em] xl:text-[2.7rem]">
            {aside.title}
          </p>
          <p className="mt-4 max-w-[23rem] text-[14.5px] leading-relaxed text-paper/70">
            {aside.note}
          </p>
          <StageList className="mt-10" />
        </div>

        <p className="relative z-10 mt-10 hidden font-mono text-[10.5px] uppercase tracking-[0.16em] text-paper/55 lg:block">
          150+ applications · 20+ portals · one desk
        </p>
      </aside>

      <main
        id="main"
        tabIndex={-1}
        className="flex flex-col px-5 pb-12 pt-4 outline-none sm:px-8 sm:pt-6 lg:px-14 lg:pb-10 lg:pt-8 xl:px-24"
      >
        <div className="flex min-h-10 items-center justify-end text-[13px] text-ink-soft">
          {topAction}
        </div>
        <div className="mx-auto flex w-full max-w-[26.5rem] flex-1 flex-col justify-center py-8 sm:py-10 lg:py-12">
          {children}
        </div>
      </main>
    </div>
  );
}