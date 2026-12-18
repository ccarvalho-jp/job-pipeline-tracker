import { NextResponse } from 'next/server';

import { MAX_RESUME_BYTES } from '@/lib/domain/pdf';
import { createResume, listResumes } from '@/server/services/resumes';
import { AppError } from '@/server/errors';
import { assertSameOrigin, handleApi, requireUser, validationError } from '@/server/http';

export async function GET() {
  return handleApi(async () => {
    const user = await requireUser();
    const resumes = await listResumes(user.id);
    return NextResponse.json({ resumes });
  });
}

export async function POST(request: Request) {
  return handleApi(async () => {
    const user = await requireUser();
    assertSameOrigin(request);

    let form: FormData;
    try {
      form = await request.formData();
    } catch {
      throw validationError('Upload a PDF file.');
    }

    const nameField = form.get('name');
    const file = form.get('file');

    if (typeof nameField !== 'string') {
      throw validationError('Give this version a name.');
    }
    if (!(file instanceof File)) {
      throw validationError('Choose a PDF file to upload.');
    }
    // Reject before reading an oversized file into memory.
    if (file.size > MAX_RESUME_BYTES) {
      throw new AppError('FILE_TOO_LARGE', 'PDF files must be 5 MB or smaller.', 413);
    }

    const data = Buffer.from(await file.arrayBuffer());
    const resume = await createResume(user.id, {
      name: nameField,
      fileName: file.name,
      mimeType: file.type,
      data,
    });

    return NextResponse.json({ resume }, { status: 201 });
  });
}
