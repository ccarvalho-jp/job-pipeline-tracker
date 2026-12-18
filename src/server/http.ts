import 'server-only';

import { NextResponse } from 'next/server';
import type { z } from 'zod';

import { getSessionUser, type SessionUser } from '@/lib/auth/session';

import { AppError, notFound, validationError } from './errors';

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AppError('UNAUTHENTICATED', 'You need to sign in to do that.', 401);
  }
  return user;
}

export { notFound, validationError };

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw validationError();
  }
}

export async function readValidated<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.infer<S>> {
  const parsed = schema.safeParse(await readJson(request));
  if (!parsed.success) {
    throw validationError(parsed.error.issues[0]?.message ?? 'Invalid data.');
  }
  return parsed.data;
}

/**
 * Blocks cross-site state-changing requests. Browsers always send Origin on
 * fetch/POST; non-browser clients (tests, CLI) that omit it are allowed through
 * because the session cookie is SameSite=Lax anyway.
 */
export function assertSameOrigin(request: Request): void {
  const source = request.headers.get('origin') ?? request.headers.get('referer');
  if (!source) return;

  try {
    const requestUrl = new URL(request.url);
    const host = request.headers.get('host');
    const protocol =
      request.headers.get('x-forwarded-proto') ?? requestUrl.protocol.replace(':', '');
    const expectedOrigin = host ? `${protocol}://${host}` : requestUrl.origin;

    if (new URL(source).origin !== expectedOrigin) {
      throw new AppError('FORBIDDEN', 'Origin not allowed.', 403);
    }
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError('FORBIDDEN', 'Origin not allowed.', 403);
  }
}

function errorResponse(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.status },
    );
  }

  console.error('Unexpected API error:', error);
  return NextResponse.json(
    { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.' } },
    { status: 500 },
  );
}

export async function handleApi(handler: () => Promise<Response>): Promise<Response> {
  try {
    return await handler();
  } catch (error) {
    return errorResponse(error);
  }
}
