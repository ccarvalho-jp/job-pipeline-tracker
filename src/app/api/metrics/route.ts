import { NextResponse } from 'next/server';

import { handleApi, requireUser } from '@/server/http';
import { getDashboardData } from '@/server/services/metrics';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handleApi(async () => {
    const user = await requireUser();
    const data = await getDashboardData(user.id);
    return NextResponse.json(data);
  });
}