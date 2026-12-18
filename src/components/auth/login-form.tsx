'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { LoaderCircle } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { cx } from '@/components/ui/cx';

/** Email + password sign-in. Redirects to /app on success. */
export function LoginForm({ className }: { className?: string }) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    setError(null);

    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    setPending(true);

    try {
      const result = await signIn('credentials', {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (!result || result.error) {
        setError('Email or password is incorrect.');
        setPending(false);
        return;
      }

      router.push('/app');
      router.refresh();
    } catch {
      setError('Something went wrong. Please try again.');
      setPending(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className={cx('flex flex-col gap-5', className)}>
      <p className="sr-only" role="status">
        {pending ? 'Signing in.' : ''}
      </p>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <Field
        id="login-email"
        name="email"
        label="Email"
        type="email"
        inputMode="email"
        autoComplete="email"
        required
        disabled={pending}
        value={email}
        onChange={(event) => setEmail(event.target.value)}
      />

      <Field
        id="login-password"
        name="password"
        label="Password"
        type="password"
        autoComplete="current-password"
        required
        disabled={pending}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      <Button type="submit" size="lg" full disabled={pending} aria-busy={pending}>
        {pending ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" strokeWidth={2.2} />
        ) : null}
        Sign in
      </Button>
    </form>
  );
}