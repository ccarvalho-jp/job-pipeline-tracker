import { describe, expect, it } from 'vitest';

import {
  addDays,
  daysBetween,
  formatDateOnly,
  parseDateOnly,
  startOfUtcDay,
  startOfUtcWeek,
} from '@/lib/domain/dates';

describe('date-only helpers', () => {
  it('parses YYYY-MM-DD as midnight UTC', () => {
    expect(parseDateOnly('2026-12-18')?.toISOString()).toBe('2026-12-18T00:00:00.000Z');
  });

  it('rejects malformed or impossible dates', () => {
    for (const value of ['2026-02-31', '2026-13-01', '18/12/2026', '2026-12-18T00:00:00Z', '', 'x']) {
      expect(parseDateOnly(value)).toBeNull();
    }
  });

  it('accepts leap days and rejects non-leap ones', () => {
    expect(parseDateOnly('2028-02-29')).not.toBeNull();
    expect(parseDateOnly('2026-02-29')).toBeNull();
  });

  it('formats back to YYYY-MM-DD', () => {
    expect(formatDateOnly(new Date('2026-01-05T23:59:59.000Z'))).toBe('2026-01-05');
  });

  it('adds days across month and year boundaries', () => {
    expect(formatDateOnly(addDays(new Date('2026-12-30T00:00:00Z'), 3))).toBe('2027-01-02');
    expect(formatDateOnly(addDays(new Date('2026-03-01T00:00:00Z'), -1))).toBe('2026-02-28');
  });

  it('truncates to the start of the UTC day', () => {
    expect(startOfUtcDay(new Date('2026-12-18T23:59:59.999Z')).toISOString()).toBe(
      '2026-12-18T00:00:00.000Z',
    );
  });

  it('measures fractional days between timestamps', () => {
    expect(daysBetween(new Date('2026-12-01T00:00:00Z'), new Date('2026-12-04T12:00:00Z'))).toBe(3.5);
  });
});

describe('startOfUtcWeek (Monday)', () => {
  it.each([
    ['2026-12-14T15:00:00Z', '2026-12-14'], // Monday
    ['2026-12-16T00:00:00Z', '2026-12-14'], // Wednesday
    ['2026-12-20T23:59:59Z', '2026-12-14'], // Sunday
    ['2026-12-21T00:00:00Z', '2026-12-21'], // next Monday
    ['2027-01-01T10:00:00Z', '2026-12-28'], // Friday across year boundary
  ])('%s belongs to the week of %s', (input, expected) => {
    expect(formatDateOnly(startOfUtcWeek(new Date(input)))).toBe(expected);
  });
});
