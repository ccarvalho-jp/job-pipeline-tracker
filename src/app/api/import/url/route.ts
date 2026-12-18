import { NextResponse } from 'next/server';

import { importUrlSchema } from '@/lib/validation/import';
import { importJobFromUrl } from '@/server/import/service';
import { assertSameOrigin, handleApi, readValidated, requireUser } from '@/server/http';

/**
 * Fills company/role from a public job page title. Always answers 200 with
 * { ok } so the client can fall back to manual entry on any failure.
 */
export async function POST(request: Request) {
  return handleApi(async () => {
    await requireUser();
    assertSameOrigin(request);
    const input = await readValidated(request, importUrlSchema);
    const result = await importJobFromUrl(input.url);
    return NextResponse.json(result);
  });
}
