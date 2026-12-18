import { NextResponse } from 'next/server';

import { getDemoAccount } from '@/lib/demo';
import { signIn } from '@/server/auth';
import { appBaseUrl } from '@/server/email/provider';
import { isAppError } from '@/server/errors';
import { assertSameOrigin } from '@/server/http';

export async function POST(request: Request) {
  const demo = getDemoAccount();

  if (!demo) {
    return NextResponse.json(
      { error: { code: 'DEMO_DISABLED', message: 'Demo mode is not enabled.' } },
      { status: 404 },
    );
  }

  try {
    assertSameOrigin(request);
    await signIn('credentials', {
      email: demo.email,
      password: demo.password,
      redirect: false,
    });
  } catch (error) {
    if (isAppError(error)) {
      return NextResponse.json(
        { error: { code: error.code, message: error.message } },
        { status: error.status },
      );
    }
    // Seeded demo user is missing or the password does not match.
    return NextResponse.redirect(new URL('/login?demo=unavailable', appBaseUrl()), {
      status: 303,
    });
  }

  return NextResponse.redirect(new URL('/app', appBaseUrl()), { status: 303 });
}
