import { NextResponse } from 'next/server';

import { isAuthorizedCron } from '@/server/cron';
import { AppError } from '@/server/errors';
import { handleApi } from '@/server/http';
import { runDailyAlerts } from '@/server/services/alerts';

export const dynamic = 'force-dynamic';

/**
 * Daily alerts job. Point Vercel Cron (or any scheduler) at this route with
 * "Authorization: Bearer $CRON_SECRET".
 */
export async function GET(request: Request) {
  return handleApi(async () => {
    const secret = process.env.CRON_SECRET?.trim();

    if (!secret) {
      throw new AppError(
        'CRON_DISABLED',
        'The alerts endpoint is disabled: CRON_SECRET is not set.',
        503,
      );
    }

    if (!isAuthorizedCron(request, secret)) {
      throw new AppError('UNAUTHENTICATED', 'Invalid cron credentials.', 401);
    }

    const summary = await runDailyAlerts();
    return NextResponse.json({ ok: true, ...summary });
  });
}