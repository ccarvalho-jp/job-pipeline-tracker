import { describe, expect, it } from 'vitest';

import { MS_PER_DAY, addDays } from '@/lib/domain/dates';
import { STALE_AFTER_DAYS, daysWithoutMovement, isStale } from '@/lib/domain/stale';

const now = new Date('2026-12-18T12:00:00.000Z');

describe('stale applications', () => {
  it('uses a 14 day threshold', () => {
    expect(STALE_AFTER_DAYS).toBe(14);
  });

  it('is not stale one millisecond before 14 days', () => {
    const lastChange = new Date(now.getTime() - (14 * MS_PER_DAY - 1));
    expect(isStale('APPLIED', lastChange, now)).toBe(false);
  });

  it('is stale exactly at 14 days without movement', () => {
    expect(isStale('APPLIED', addDays(now, -14), now)).toBe(true);
    expect(isStale('SCREENING', addDays(now, -14), now)).toBe(true);
    expect(isStale('INTERVIEW', addDays(now, -14), now)).toBe(true);
  });

  it('is stale when well past the threshold', () => {
    expect(isStale('INTERVIEW', addDays(now, -45), now)).toBe(true);
  });

  it('never flags terminal stages, no matter how old', () => {
    expect(isStale('OFFER', addDays(now, -100), now)).toBe(false);
    expect(isStale('REJECTED', addDays(now, -100), now)).toBe(false);
  });

  it('supports a custom threshold', () => {
    expect(isStale('APPLIED', addDays(now, -7), now, 7)).toBe(true);
    expect(isStale('APPLIED', addDays(now, -6), now, 7)).toBe(false);
  });

  it('counts full days without movement, never negative', () => {
    expect(daysWithoutMovement(addDays(now, -14), now)).toBe(14);
    expect(daysWithoutMovement(new Date(now.getTime() - MS_PER_DAY * 3.9), now)).toBe(3);
    expect(daysWithoutMovement(addDays(now, 2), now)).toBe(0);
  });
});
