import { describe, expect, it } from 'vitest';

import {
  MAX_RESUME_BYTES,
  MAX_RESUME_NAME_LENGTH,
  hasPdfSignature,
  sanitizeFileName,
  validateResumeUpload,
} from '@/lib/domain/pdf';

const pdfBytes = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n');
const textBytes = new TextEncoder().encode('just a plain text file');

describe('validateResumeUpload', () => {
  it('accepts a real PDF under 5 MB', () => {
    expect(
      validateResumeUpload({
        name: 'Backend · v2',
        mimeType: 'application/pdf',
        sizeBytes: pdfBytes.length,
        data: pdfBytes,
      }),
    ).toEqual({ ok: true });
  });

  it('accepts a PDF whose MIME type was not sent by the browser', () => {
    expect(
      validateResumeUpload({
        name: 'Backend · v2',
        mimeType: '',
        sizeBytes: pdfBytes.length,
        data: pdfBytes,
      }),
    ).toEqual({ ok: true });
  });

  it('rejects a text file pretending to be a PDF by MIME type', () => {
    const result = validateResumeUpload({
      name: 'CV',
      mimeType: 'text/plain',
      sizeBytes: pdfBytes.length,
      data: pdfBytes,
    });
    expect(result).toMatchObject({ ok: false, code: 'NOT_PDF' });
  });

  it('rejects a renamed .txt even when the MIME type says application/pdf', () => {
    const result = validateResumeUpload({
      name: 'CV',
      mimeType: 'application/pdf',
      sizeBytes: textBytes.length,
      data: textBytes,
    });
    expect(result).toMatchObject({ ok: false, code: 'NOT_PDF' });
  });

  it('rejects empty files', () => {
    const result = validateResumeUpload({ name: 'CV', mimeType: 'application/pdf', sizeBytes: 0, data: new Uint8Array() });
    expect(result).toMatchObject({ ok: false, code: 'EMPTY_FILE' });
  });

  it('rejects files larger than 5 MB', () => {
    const result = validateResumeUpload({
      name: 'CV',
      mimeType: 'application/pdf',
      sizeBytes: MAX_RESUME_BYTES + 1,
      data: pdfBytes,
    });
    expect(result).toMatchObject({ ok: false, code: 'TOO_LARGE' });
  });

  it('accepts a file of exactly 5 MB', () => {
    const padded = new Uint8Array(MAX_RESUME_BYTES);
    padded.set(pdfBytes.subarray(0, 5));
    expect(
      validateResumeUpload({
        name: 'CV',
        mimeType: 'application/pdf',
        sizeBytes: padded.length,
        data: padded,
      }),
    ).toEqual({ ok: true });
  });

  it('requires a non-empty name within the limit', () => {
    const base = { mimeType: 'application/pdf', sizeBytes: pdfBytes.length, data: pdfBytes };
    expect(validateResumeUpload({ ...base, name: '   ' })).toMatchObject({ ok: false, code: 'INVALID_NAME' });
    expect(validateResumeUpload({ ...base, name: 'x'.repeat(MAX_RESUME_NAME_LENGTH + 1) })).toMatchObject({
      ok: false,
      code: 'INVALID_NAME',
    });
  });
});

describe('PDF helpers', () => {
  it('detects the %PDF- signature only at the start of the file', () => {
    expect(hasPdfSignature(pdfBytes)).toBe(true);
    expect(hasPdfSignature(textBytes)).toBe(false);
    expect(hasPdfSignature(new TextEncoder().encode('%PDF'))).toBe(false);
  });

  it('strips paths, quotes and control characters from stored file names', () => {
    expect(sanitizeFileName('../../etc/passwd')).toBe('passwd');
    expect(sanitizeFileName('C:\\Users\\me\\cv "final".pdf')).toBe('cv final.pdf');
    expect(sanitizeFileName('bad\nname\u0000.pdf')).toBe('badname.pdf');
    expect(sanitizeFileName('')).toBe('resume.pdf');
  });
});
