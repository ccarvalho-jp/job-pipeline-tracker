import { NextResponse } from 'next/server';

import { getResumeFile } from '@/server/services/resumes';
import { handleApi, requireUser } from '@/server/http';

type RouteContext = { params: Promise<{ id: string }> };

function contentDisposition(fileName: string): string {
  const asciiFallback = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_') || 'resume.pdf';
  const encoded = encodeURIComponent(fileName);
  return `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encoded}`;
}

export async function GET(_request: Request, context: RouteContext) {
  return handleApi(async () => {
    const user = await requireUser();
    const { id } = await context.params;
    const file = await getResumeFile(user.id, id);

    return new NextResponse(new Uint8Array(file.data), {
      headers: {
        'Content-Type': 'application/pdf',
        'Content-Length': String(file.sizeBytes),
        'Content-Disposition': contentDisposition(file.fileName),
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  });
}
