import { NextResponse } from 'next/server';

import { followUpUpdateSchema } from '@/lib/validation/applications';
import { deleteFollowUp, setFollowUpDone } from '@/server/services/followups';
import { assertSameOrigin, handleApi, readValidated, requireUser } from '@/server/http';

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = await readValidated(request, followUpUpdateSchema);
    const followUp = await setFollowUpDone(user.id, id, input.done);
    return NextResponse.json({ followUp });
  });
}

export async function DELETE(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    await deleteFollowUp(user.id, id);
    return new NextResponse(null, { status: 204 });
  });
}