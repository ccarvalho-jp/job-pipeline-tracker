import type { Metadata } from 'next';
import Link from 'next/link';
import { Check } from 'lucide-react';

import { AuthShell } from '@/components/auth/auth-shell';
import { RegisterForm } from '@/components/auth/register-form';
import { linkClass } from '@/components/ui/button';
import { cx } from '@/components/ui/cx';

export const metadata: Metadata = {
  title: 'Create account',
  description:
    'Create your Job Pipeline Tracker account: a private five-stage pipeline, follow-up reminders and a metrics dashboard.',
};

const INSIDE = [
  'A five-stage board, from Applied to Offer',
  'Follow-up reminders and 14-day stale alerts',
  'Resume versions and a metrics dashboard',
];

export default function RegisterPage() {
  return (
    <AuthShell
      aside={{
        eyebrow: 'New account',
        title: (
          <>
            A clean desk for a <em className="italic text-paper/85">focused search</em>.
          </>
        ),
        note: 'Start with an empty pipeline. Add the roles you are already tracking and let the board keep the dates, nudges and numbers.',
      }}
      topAction={
        <p>
          Already have an account?{' '}
          <Link href="/login" className={cx(linkClass, 'text-[13px]')}>
            Sign in
          </Link>
        </p>
      }
    >
      <p className="eyebrow text-pine">Create account</p>
      <h1 className="mt-3.5 font-display text-[2.4rem] font-semibold leading-[1.02] tracking-[-0.025em] text-ink sm:text-[2.8rem]">
        Set up your desk.
      </h1>
      <p className="mt-3 text-[14.5px] leading-relaxed text-ink-soft">
        One place for the whole search, private to you. It takes about a minute.
      </p>

      <RegisterForm className="mt-7" />

      <div className="mt-8 border-t border-line pt-5">
        <p className="eyebrow text-ink-muted">What&apos;s inside</p>
        <ul className="mt-3 flex flex-col gap-2">
          {INSIDE.map((item) => (
            <li key={item} className="flex gap-2.5 text-[13.5px] leading-relaxed text-ink-soft">
              <Check aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-pine" strokeWidth={2.2} />
              {item}
            </li>
          ))}
        </ul>
      </div>
    </AuthShell>
  );
}