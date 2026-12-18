import type { Metadata } from 'next';
import Link from 'next/link';

import { AuthShell } from '@/components/auth/auth-shell';
import { LoginForm } from '@/components/auth/login-form';
import { Alert } from '@/components/ui/alert';
import { buttonClass, linkClass } from '@/components/ui/button';
import { cx } from '@/components/ui/cx';
import { getDemoAccount } from '@/lib/demo';

export const metadata: Metadata = {
  title: 'Sign in',
  description: 'Sign in to your Job Pipeline Tracker desk and pick up your search where you left it.',
};

type LoginPageProps = {
  searchParams: Promise<{ demo?: string; registered?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const demo = getDemoAccount();
  const demoUnavailable = params.demo === 'unavailable';
  const registered = Boolean(params.registered);

  return (
    <AuthShell
      aside={{
        eyebrow: 'The desk',
        title: (
          <>
            Back at <em className="italic text-paper/85">the desk</em>.
          </>
        ),
        note: 'Sign in to pick up your pipeline where you left it — every application, follow-up and resume version in one place.',
      }}
      topAction={
        <p>
          New here?{' '}
          <Link href="/register" className={cx(linkClass, 'text-[13px]')}>
            Create account
          </Link>
        </p>
      }
    >
      <p className="eyebrow text-pine">Sign in</p>
      <h1 className="mt-3.5 font-display text-[2.4rem] font-semibold leading-[1.02] tracking-[-0.025em] text-ink sm:text-[2.8rem]">
        Welcome back.
      </h1>
      <p className="mt-3 text-[14.5px] leading-relaxed text-ink-soft">
        Sign in to continue with your search.
      </p>

      {demoUnavailable || registered ? (
        <div className="mt-6 flex flex-col gap-3">
          {demoUnavailable ? (
            <Alert tone="warning" title="The demo is not ready yet">
              The demo account isn&apos;t seeded yet. Run{' '}
              <code className="whitespace-nowrap rounded bg-white/55 px-1.5 py-0.5 font-mono text-[0.85em]">
                npm run db:seed
              </code>{' '}
              and try again.
            </Alert>
          ) : null}
          {registered ? (
            <Alert tone="success">Account created. Sign in to continue.</Alert>
          ) : null}
        </div>
      ) : null}

      <LoginForm className="mt-7" />

      {demo ? (
        <section
          aria-labelledby="demo-heading"
          className="mt-8 rounded-panel border border-line bg-card/80 p-5"
        >
          <h2 id="demo-heading" className="text-[13.5px] font-semibold text-ink">
            Just looking around?
          </h2>
          <p className="mt-1 text-[13px] leading-relaxed text-ink-soft">
            Open the demo desk. Forty fictional applications are already loaded.
          </p>
          <form method="POST" action="/api/demo/login" className="mt-4">
            <button
              type="submit"
              className={buttonClass({ variant: 'secondary', size: 'md', full: true })}
            >
              Try the demo
            </button>
          </form>
          <dl className="mt-3.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 font-mono text-[11.5px]">
            <dt className="text-ink-muted">Email</dt>
            <dd className="select-all truncate text-ink-soft">{demo.email}</dd>
            <dt className="text-ink-muted">Password</dt>
            <dd className="select-all truncate text-ink-soft">{demo.password}</dd>
          </dl>
          <p className="mt-2.5 text-[11.5px] leading-relaxed text-ink-muted">
            Or sign in above with these details.
          </p>
        </section>
      ) : null}

      <p className="mt-6 text-center text-[12px] leading-relaxed text-ink-muted">
        Your applications are visible only to your account.
      </p>
    </AuthShell>
  );
}