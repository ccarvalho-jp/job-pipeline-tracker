'use client';

import { useState } from 'react';
import { signOut } from 'next-auth/react';
import { LoaderCircle, LogOut } from 'lucide-react';

import { buttonClass } from '@/components/ui/button';
import { cx } from '@/components/ui/cx';

/** Signs out and returns to /login. Accessible name is always "Sign out". */
export function LogoutButton({ className }: { className?: string }) {
  const [pending, setPending] = useState(false);

  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      onClick={() => {
        setPending(true);
        void signOut({ callbackUrl: '/login' });
      }}
      className={cx(buttonClass({ variant: 'secondary', size: 'sm' }), 'gap-1.5', className)}
    >
      {pending ? (
        <LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" strokeWidth={2.2} />
      ) : (
        <LogOut aria-hidden="true" className="size-3.5" strokeWidth={2} />
      )}
      Sign out
    </button>
  );
}