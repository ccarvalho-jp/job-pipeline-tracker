import { NextResponse } from 'next/server';

import { followUpCreateSchema } from '@/lib/validation/applications';
import { createFollowUp } from '@/server/services/followups';
import { assertSameOrigin, handleApi, readValidated, requireUser } from '@/server/http';

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = await readValidated(request, followUpCreateSchema);
    const followUp = await createFollowUp(user.id, id, input);
    return NextResponse.json({ followUp }, { status: 201 });
  });
}
