import 'server-only';

import { sanitizeFileName, validateResumeUpload } from '@/lib/domain/pdf';
import { prisma } from '@/server/db';
import { AppError, notFound } from '@/server/errors';

export type ResumeSummary = {
  id: string;
  name: string;
  fileName: string;
  sizeBytes: number;
  createdAt: string;
  usageCount: number;
};

export type ResumeUploadInput = {
  name: string;
  fileName: string;
  mimeType: string;
  data: Buffer;
};

export async function listResumes(userId: string): Promise<ResumeSummary[]> {
  const rows = await prisma.resumeVersion.findMany({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true,
      name: true,
      fileName: true,
      sizeBytes: true,
      createdAt: true,
      _count: { select: { applications: true } },
    },
  });

  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    fileName: row.fileName,
    sizeBytes: row.sizeBytes,
    createdAt: row.createdAt.toISOString(),
    usageCount: row._count.applications,
  }));
}

export async function createResume(
  userId: string,
  input: ResumeUploadInput,
): Promise<ResumeSummary> {
  const check = validateResumeUpload({
    name: input.name,
    mimeType: input.mimeType,
    sizeBytes: input.data.length,
    data: input.data,
  });

  if (!check.ok) {
    if (check.code === 'TOO_LARGE') {
      throw new AppError('FILE_TOO_LARGE', check.message, 413);
    }
    throw new AppError('INVALID_FILE', check.message, 422);
  }

  const created = await prisma.resumeVersion.create({
    data: {
      userId,
      name: input.name.trim(),
      fileName: sanitizeFileName(input.fileName),
      mimeType: 'application/pdf',
      sizeBytes: input.data.length,
      data: new Uint8Array(input.data),
    },
    select: { id: true, name: true, fileName: true, sizeBytes: true, createdAt: true },
  });

  return {
    id: created.id,
    name: created.name,
    fileName: created.fileName,
    sizeBytes: created.sizeBytes,
    createdAt: created.createdAt.toISOString(),
    usageCount: 0,
  };
}

export async function getResumeFile(
  userId: string,
  resumeId: string,
): Promise<{ fileName: string; mimeType: string; sizeBytes: number; data: Buffer }> {
  const row = await prisma.resumeVersion.findFirst({
    where: { id: resumeId, userId },
    select: { fileName: true, mimeType: true, sizeBytes: true, data: true },
  });
  if (!row) throw notFound('Resume not found.');

  return {
    fileName: row.fileName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    data: Buffer.from(row.data),
  };
}

export async function deleteResume(userId: string, resumeId: string): Promise<void> {
  const result = await prisma.resumeVersion.deleteMany({ where: { id: resumeId, userId } });
  if (result.count === 0) throw notFound('Resume not found.');
}
