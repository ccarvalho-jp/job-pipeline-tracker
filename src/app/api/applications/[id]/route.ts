import { NextResponse } from 'next/server';

import { applicationUpdateSchema } from '@/lib/validation/applications';
import {
  deleteApplication,
  getApplication,
  updateApplication,
} from '@/server/services/applications';
import { assertSameOrigin, handleApi, readValidated, requireUser } from '@/server/http';

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const application = await getApplication(user.id, id);
    return NextResponse.json({ application });
  });
}

export async function PATCH(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    const input = await readValidated(request, applicationUpdateSchema);
    const application = await updateApplication(user.id, id, input);
    return NextResponse.json({ application });
  });
}

export async function DELETE(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    await deleteApplication(user.id, id);
    return new NextResponse(null, { status: 204 });
  });
}
