import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({
  user: null as null | { id: string; name: string; email: string },
}));

vi.mock('@/lib/auth/session', () => ({
  getSessionUser: async () => session.user,
}));

import { POST as createApplicationRoute } from '@/app/api/applications/route';
import { GET as getApplicationRoute } from '@/app/api/applications/[id]/route';
import { POST as uploadResumeRoute, GET as listResumesRoute } from '@/app/api/resumes/route';
import { DELETE as deleteResumeRoute } from '@/app/api/resumes/[id]/route';
import { GET as downloadResumeRoute } from '@/app/api/resumes/[id]/download/route';
import { MAX_RESUME_BYTES } from '@/lib/domain/pdf';
import { AppError } from '@/server/errors';
import { createResume, deleteResume, getResumeFile, listResumes } from '@/server/services/resumes';

import { resetDatabase, testDb } from './db';

const PDF = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n');

type Ctx = { params: Promise<{ id: string }> };
const ctx = (id: string): Ctx => ({ params: Promise.resolve({ id }) });

async function makeUser(email: string, name = 'User') {
  return testDb.user.create({ data: { name, email, passwordHash: 'hash' } });
}

function uploadRequest(fields: { name?: string; file?: File | null; origin?: string }): Request {
  const form = new FormData();
  if (fields.name !== undefined) form.set('name', fields.name);
  if (fields.file) form.set('file', fields.file);
  return new Request('http://localhost/api/resumes', {
    method: 'POST',
    headers: { Origin: fields.origin ?? 'http://localhost' },
    body: form,
  });
}

function pdfFile(name = 'cv.pdf', bytes: Uint8Array = PDF, type = 'application/pdf'): File {
  return new File([new Uint8Array(bytes)], name, { type });
}

beforeEach(async () => {
  await resetDatabase();
  session.user = null;
});

afterAll(async () => {
  await testDb.$disconnect();
});

describe('resumes service', () => {
  it('stores the PDF and returns metadata without the bytes', async () => {
    const user = await makeUser('a@example.com');
    const resume = await createResume(user.id, {
      name: ' Backend · v1 ',
      fileName: 'cv.pdf',
      mimeType: 'application/pdf',
      data: PDF,
    });

    expect(resume).toMatchObject({ name: 'Backend · v1', fileName: 'cv.pdf', sizeBytes: PDF.length, usageCount: 0 });
    expect(resume).not.toHaveProperty('data');

    const file = await getResumeFile(user.id, resume.id);
    expect(Buffer.compare(file.data, PDF)).toBe(0);
  });

  it('counts how many applications use each version', async () => {
    const user = await makeUser('a@example.com');
    const resume = await createResume(user.id, {
      name: 'Backend · v1',
      fileName: 'cv.pdf',
      mimeType: 'application/pdf',
      data: PDF,
    });
    session.user = user;

    const response = await createApplicationRoute(
      new Request('http://localhost/api/applications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' },
        body: JSON.stringify({
          company: 'Kestrel Cloud',
          role: 'Backend Engineer',
          portal: 'LINKEDIN',
          appliedAt: '2026-12-10',
          resumeVersionId: resume.id,
        }),
      }),
    );
    expect(response.status).toBe(201);

    const list = await listResumes(user.id);
    expect(list[0]?.usageCount).toBe(1);
  });

  it('rejects non-PDF and oversized files with typed errors', async () => {
    const user = await makeUser('a@example.com');

    await expect(
      createResume(user.id, {
        name: 'Fake',
        fileName: 'cv.txt',
        mimeType: 'text/plain',
        data: Buffer.from('hello'),
      }),
    ).rejects.toMatchObject({ code: 'INVALID_FILE', status: 422 });

    await expect(
      createResume(user.id, {
        name: 'Huge',
        fileName: 'cv.pdf',
        mimeType: 'application/pdf',
        data: Buffer.concat([PDF, Buffer.alloc(MAX_RESUME_BYTES)]),
      }),
    ).rejects.toMatchObject({ code: 'FILE_TOO_LARGE', status: 413 });
  });

  it('never returns or deletes another user resume', async () => {
    const alice = await makeUser('alice@example.com');
    const bob = await makeUser('bob@example.com');
    const resume = await createResume(alice.id, {
      name: 'Backend · v1',
      fileName: 'cv.pdf',
      mimeType: 'application/pdf',
      data: PDF,
    });

    await expect(getResumeFile(bob.id, resume.id)).rejects.toBeInstanceOf(AppError);
    await expect(deleteResume(bob.id, resume.id)).rejects.toMatchObject({ status: 404 });
    expect(await getResumeFile(alice.id, resume.id)).toBeTruthy();
  });

  it('unlinks the resume from applications when the version is deleted', async () => {
    const alice = await makeUser('alice@example.com');
    session.user = alice;
    const resume = await createResume(alice.id, {
      name: 'Backend · v1',
      fileName: 'cv.pdf',
      mimeType: 'application/pdf',
      data: PDF,
    });
    const created = await (
      await createApplicationRoute(
        new Request('http://localhost/api/applications', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' },
          body: JSON.stringify({
            company: 'Kestrel Cloud',
            role: 'Backend Engineer',
            portal: 'OTHER',
            appliedAt: '2026-12-10',
            resumeVersionId: resume.id,
          }),
        }),
      )
    ).json();

    await deleteResume(alice.id, resume.id);

    const detail = await (
      await getApplicationRoute(
        new Request(`http://localhost/api/applications/${created.application.id}`, { method: 'GET' }),
        ctx(created.application.id),
      )
    ).json();
    expect(detail.application.resumeVersionId).toBeNull();
    expect(detail.application.resumeVersion).toBeNull();
  });
});

describe('resume routes', () => {
  it('returns 401 without a session', async () => {
    expect((await listResumesRoute()).status).toBe(401);
    expect((await uploadResumeRoute(uploadRequest({ name: 'v1', file: pdfFile() }))).status).toBe(401);
    expect((await downloadResumeRoute(new Request('http://localhost/api/resumes/x/download'), ctx('x'))).status).toBe(401);
    expect((await deleteResumeRoute(new Request('http://localhost/api/resumes/x', { method: 'DELETE' }), ctx('x'))).status).toBe(401);
  });

  it('uploads a PDF via multipart form data and lists it', async () => {
    session.user = await makeUser('a@example.com');

    const response = await uploadResumeRoute(uploadRequest({ name: 'Backend · v1', file: pdfFile('cv-backend.pdf') }));
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.resume).toMatchObject({ name: 'Backend · v1', fileName: 'cv-backend.pdf', sizeBytes: PDF.length });

    const list = await (await listResumesRoute()).json();
    expect(list.resumes).toHaveLength(1);
    expect(list.resumes[0].id).toBe(body.resume.id);
  });

  it('rejects a .txt declared as PDF (magic bytes check)', async () => {
    session.user = await makeUser('a@example.com');
    const response = await uploadResumeRoute(
      uploadRequest({ name: 'Fake', file: pdfFile('cv.pdf', new TextEncoder().encode('not a pdf')) }),
    );
    expect(response.status).toBe(422);
    expect((await response.json()).error.code).toBe('INVALID_FILE');
  });

  it('rejects a text/plain upload', async () => {
    session.user = await makeUser('a@example.com');
    const response = await uploadResumeRoute(
      uploadRequest({ name: 'Notes', file: pdfFile('notes.txt', PDF, 'text/plain') }),
    );
    expect(response.status).toBe(422);
  });

  it('returns 413 for files larger than 5 MB', async () => {
    session.user = await makeUser('a@example.com');
    const big = new Uint8Array(MAX_RESUME_BYTES + 1);
    big.set(PDF.subarray(0, 5));

    const response = await uploadResumeRoute(uploadRequest({ name: 'Huge', file: pdfFile('huge.pdf', big) }));
    expect(response.status).toBe(413);
    expect((await response.json()).error.code).toBe('FILE_TOO_LARGE');
  });

  it('returns 422 when file or name is missing', async () => {
    session.user = await makeUser('a@example.com');
    expect((await uploadResumeRoute(uploadRequest({ name: 'No file' }))).status).toBe(422);
    expect((await uploadResumeRoute(uploadRequest({ file: pdfFile() }))).status).toBe(422);
    expect((await uploadResumeRoute(uploadRequest({ name: '   ', file: pdfFile() }))).status).toBe(422);
  });

  it('rejects cross-origin uploads and deletes', async () => {
    const user = await makeUser('a@example.com');
    session.user = user;
    expect(
      (await uploadResumeRoute(uploadRequest({ name: 'v1', file: pdfFile(), origin: 'http://evil.example' }))).status,
    ).toBe(403);

    const resume = await createResume(user.id, {
      name: 'v1',
      fileName: 'cv.pdf',
      mimeType: 'application/pdf',
      data: PDF,
    });
    const crossDelete = new Request(`http://localhost/api/resumes/${resume.id}`, {
      method: 'DELETE',
      headers: { Origin: 'http://evil.example' },
    });
    expect((await deleteResumeRoute(crossDelete, ctx(resume.id))).status).toBe(403);
  });

  it('downloads the stored PDF only for its owner', async () => {
    const alice = await makeUser('alice@example.com');
    const bob = await makeUser('bob@example.com');
    const resume = await createResume(alice.id, {
      name: 'Backend · v1',
      fileName: 'cv backend.pdf',
      mimeType: 'application/pdf',
      data: PDF,
    });

    session.user = alice;
    const ok = await downloadResumeRoute(
      new Request(`http://localhost/api/resumes/${resume.id}/download`),
      ctx(resume.id),
    );
    expect(ok.status).toBe(200);
    expect(ok.headers.get('content-type')).toBe('application/pdf');
    expect(ok.headers.get('content-disposition')).toContain('attachment;');
    expect(ok.headers.get('content-disposition')).toContain('cv%20backend.pdf');
    expect(Buffer.from(await ok.arrayBuffer()).subarray(0, 5).toString()).toBe('%PDF-');

    session.user = bob;
    const forbidden = await downloadResumeRoute(
      new Request(`http://localhost/api/resumes/${resume.id}/download`),
      ctx(resume.id),
    );
    expect(forbidden.status).toBe(404);
  });

  it('deletes a resume through the API', async () => {
    const user = await makeUser('a@example.com');
    session.user = user;
    const resume = await createResume(user.id, {
      name: 'v1',
      fileName: 'cv.pdf',
      mimeType: 'application/pdf',
      data: PDF,
    });

    const request = new Request(`http://localhost/api/resumes/${resume.id}`, {
      method: 'DELETE',
      headers: { Origin: 'http://localhost' },
    });
    expect((await deleteResumeRoute(request, ctx(resume.id))).status).toBe(204);
    expect(await testDb.resumeVersion.count()).toBe(0);
  });
});
