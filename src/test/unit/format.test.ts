import { describe, expect, it } from 'vitest';

import {
  formatBytes,
  formatDate,
  formatDateTime,
  formatPercent,
  formatWeekLabel,
  toDateInputValue,
} from '@/lib/format';
import { followUpAlertMessage, staleAlertMessage } from '@/lib/domain/alerts';

describe('display formatting', () => {
  it('formats dates in UTC so server and browser agree', () => {
    expect(formatDate(new Date('2026-12-18T23:30:00.000Z'))).toBe('Dec 18, 2026');
    expect(formatDateTime(new Date('2026-12-18T09:05:00.000Z'))).toBe('Dec 18, 2026 · 09:05 UTC');
    expect(toDateInputValue(new Date('2026-12-18T23:30:00.000Z'))).toBe('2026-12-18');
  });

  it('formats week labels from date-only strings', () => {
    expect(formatWeekLabel('2026-12-14')).toBe('Dec 14');
  });

  it('rounds percentages to whole numbers', () => {
    expect(formatPercent(0)).toBe('0%');
    expect(formatPercent(0.6)).toBe('60%');
    expect(formatPercent(0.666)).toBe('67%');
    expect(formatPercent(1)).toBe('100%');
  });

  it('formats byte sizes compactly', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});

describe('alert messages', () => {
  it('describes stale applications with the day count', () => {
    expect(staleAlertMessage({ company: 'Kestrel Cloud', role: 'Backend Engineer', days: 21 })).toBe(
      'Kestrel Cloud · Backend Engineer — no movement for 21 days.',
    );
  });

  it('describes due follow-ups by company and role', () => {
    expect(followUpAlertMessage({ company: 'Tidepool Analytics', role: 'Data Engineer' })).toBe(
      'Follow up with Tidepool Analytics about Data Engineer.',
    );
  });
});
