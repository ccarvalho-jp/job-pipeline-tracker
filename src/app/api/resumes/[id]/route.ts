import { NextResponse } from 'next/server';

import { deleteResume } from '@/server/services/resumes';
import { assertSameOrigin, handleApi, requireUser } from '@/server/http';

type RouteContext = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const { id } = await context.params;
    await deleteResume(user.id, id);
    return new NextResponse(null, { status: 204 });
  });
}
