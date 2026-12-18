import { describe, expect, it } from 'vitest';

import { buildDemoPdf } from '../../../prisma/demo-pdf';
import { hasPdfSignature } from '@/lib/domain/pdf';

describe('buildDemoPdf', () => {
  const pdf = buildDemoPdf('Backend Engineer - v1', ['Line one', 'Line (two) \\ escaped']);

  it('produces a file with a valid PDF signature and trailer', () => {
    expect(hasPdfSignature(pdf)).toBe(true);
    expect(pdf.subarray(-6).toString('latin1')).toBe('%%EOF\n');
    expect(pdf.toString('latin1')).toContain('/Type /Catalog');
    expect(pdf.toString('latin1')).toContain('(Line one) Tj');
    expect(pdf.toString('latin1')).toContain('(Line \\(two\\) \\\\ escaped) Tj');
  });

  it('writes an xref table whose offsets point at each object', () => {
    const text = pdf.toString('latin1');
    const startxref = Number(text.match(/startxref\n(\d+)/)?.[1]);
    expect(text.slice(startxref, startxref + 4)).toBe('xref');

    const offsets = [...text.slice(startxref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    expect(offsets).toHaveLength(5);
    offsets.forEach((offset, index) => {
      const header = `${index + 1} 0 obj`;
      expect(text.slice(offset, offset + header.length)).toBe(header);
    });
  });

  it('keeps a 5 MB-unrelated small footprint', () => {
    expect(pdf.length).toBeGreaterThan(300);
    expect(pdf.length).toBeLessThan(5000);
  });
});