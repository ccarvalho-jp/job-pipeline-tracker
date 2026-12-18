import { NextResponse } from 'next/server';

import { applicationCreateSchema } from '@/lib/validation/applications';
import { createApplication, listApplications } from '@/server/services/applications';
import { assertSameOrigin, handleApi, readValidated, requireUser } from '@/server/http';

export async function GET() {
  return handleApi(async () => {
    const user = await requireUser();
    const applications = await listApplications(user.id);
    return NextResponse.json({ applications });
  });
}

export async function POST(request: Request) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);
    const input = await readValidated(request, applicationCreateSchema);
    const application = await createApplication(user.id, input);
    return NextResponse.json({ application }, { status: 201 });
  });
}
