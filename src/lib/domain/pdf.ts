export const MAX_RESUME_BYTES = 5 * 1024 * 1024;
export const PDF_MIME = 'application/pdf';
export const MAX_RESUME_NAME_LENGTH = 80;

export type ResumeUploadErrorCode = 'INVALID_NAME' | 'EMPTY_FILE' | 'TOO_LARGE' | 'NOT_PDF';

export type ResumeUploadCheck =
  | { ok: true }
  | { ok: false; code: ResumeUploadErrorCode; message: string };

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

export function hasPdfSignature(data: Uint8Array): boolean {
  if (data.length < PDF_MAGIC.length) return false;
  return PDF_MAGIC.every((byte, index) => data[index] === byte);
}

/**
 * "Only PDF, max 5 MB" enforced server-side:
 *  - the declared MIME type, when present, must be application/pdf
 *  - the bytes must start with the %PDF- signature (a renamed .txt is rejected)
 *  - 0 < size <= 5 MB
 */
export function validateResumeUpload(input: {
  name: string;
  mimeType: string;
  sizeBytes: number;
  data: Uint8Array;
}): ResumeUploadCheck {
  const name = input.name.trim();
  if (name.length === 0 || name.length > MAX_RESUME_NAME_LENGTH) {
    return {
      ok: false,
      code: 'INVALID_NAME',
      message: `Give this version a name (1–${MAX_RESUME_NAME_LENGTH} characters).`,
    };
  }

  if (input.sizeBytes <= 0 || input.data.length === 0) {
    return { ok: false, code: 'EMPTY_FILE', message: 'The file is empty.' };
  }

  if (input.sizeBytes > MAX_RESUME_BYTES || input.data.length > MAX_RESUME_BYTES) {
    return { ok: false, code: 'TOO_LARGE', message: 'PDF files must be 5 MB or smaller.' };
  }

  const declaredType = input.mimeType.trim().toLowerCase();
  const mimeAllowed = declaredType === '' || declaredType === PDF_MIME;
  if (!mimeAllowed || !hasPdfSignature(input.data)) {
    return { ok: false, code: 'NOT_PDF', message: 'Only PDF files are accepted.' };
  }

  return { ok: true };
}

/** Keeps only a safe display name for the stored file. */
export function sanitizeFileName(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop() ?? 'resume.pdf';
  const cleaned = base.replace(/[\u0000-\u001f\u007f"]/g, '').trim().slice(0, 160);
  return cleaned.length > 0 ? cleaned : 'resume.pdf';
}
