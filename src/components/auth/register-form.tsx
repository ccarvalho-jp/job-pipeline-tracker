'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { signIn } from 'next-auth/react';
import { LoaderCircle } from 'lucide-react';

import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { cx } from '@/components/ui/cx';

type ApiError = { error?: { message?: string } } | null;

/**
 * Creates an account, then signs in with the same credentials.
 * If the automatic sign-in fails the visitor is sent to /login?registered=1.
 */
export function RegisterForm({ className }: { className?: string }) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    setError(null);
    setPending(true);

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });

      if (response.status === 201) {
        const result = await signIn('credentials', {
          email: email.trim(),
          password,
          redirect: false,
        });

        if (!result || result.error) {
          router.push('/login?registered=1');
          return;
        }

        router.push('/app');
        router.refresh();
        return;
      }

      if (response.status === 409) {
        setError('That email is already registered. Try signing in instead.');
      } else if (response.status === 422) {
        const data = (await response.json().catch(() => null)) as ApiError;
        setError(data?.error?.message ?? 'Check the form and try again.');
      } else {
        setError('Something went wrong. Please try again.');
      }

      setPending(false);
    } catch {
      setError('Something went wrong. Please try again.');
      setPending(false);
    }
  }

  return (
    <form noValidate onSubmit={handleSubmit} className={cx('flex flex-col gap-5', className)}>
      <p className="sr-only" role="status">
        {pending ? 'Creating your account.' : ''}
      </p>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <Field
        id="register-name"
        name="name"
        label="Name"
        type="text"
        autoComplete="name"
        required
        disabled={pending}
        value={name}
        onChange={(event) => setName(event.target.value)}
      />

      <Field
        id="register-email"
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
        id="register-password"
        name="password"
        label="Password"
        type="password"
        autoComplete="new-password"
        hint="At least 8 characters."
        required
        disabled={pending}
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />

      <Button type="submit" size="lg" full disabled={pending} aria-busy={pending}>
        {pending ? (
          <LoaderCircle aria-hidden="true" className="size-4 animate-spin" strokeWidth={2.2} />
        ) : null}
        Create account
      </Button>
    </form>
  );
}