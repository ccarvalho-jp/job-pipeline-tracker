import { NextResponse } from 'next/server';

import { listActiveAlerts, runDailyAlerts } from '@/server/services/alerts';
import { assertSameOrigin, handleApi, requireUser } from '@/server/http';

/**
 * Runs the alerts job for the signed-in user only ("Check now" on the
 * dashboard). If email is configured, the digest also goes out.
 */
export async function POST(request: Request) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);

    const run = await runDailyAlerts({ userId: user.id });
    const alerts = await listActiveAlerts(user.id);

    return NextResponse.json({ run, alerts });
  });
}