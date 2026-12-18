import { NextResponse } from 'next/server';

import { statusChangeSchema } from '@/lib/validation/applications';
import { changeApplicationStatus } from '@/server/services/applications';
import { assertSameOrigin, handleApi, readValidated, requireUser } from '@/server/http';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = await readValidated(request, statusChangeSchema);
    const application = await changeApplicationStatus(user.id, id, input);
    return NextResponse.json({ application });
  });
}
