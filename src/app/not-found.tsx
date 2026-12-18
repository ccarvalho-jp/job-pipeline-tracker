import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-start justify-center px-6 py-16">
      <p className="text-sm font-medium text-stone-500">404</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900">Page not found</h1>
      <p className="mt-3 text-sm leading-relaxed text-stone-600">
        The page you asked for does not exist — or it belongs to another account.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link
          href="/app"
          className="inline-flex min-h-11 items-center rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
        >
          Go to dashboard
        </Link>
        <Link
          href="/"
          className="inline-flex min-h-11 items-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-800 transition-colors hover:bg-stone-50"
        >
          Home
        </Link>
      </div>
    </main>
  );
}
