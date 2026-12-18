import { describe, expect, it } from 'vitest';

import { addDays } from '@/lib/domain/dates';
import {
  computeMetrics,
  firstResponseAt,
  type MetricsApplication,
} from '@/lib/domain/metrics';
import type { ApplicationStatus } from '@/lib/domain/status';

// Friday, 2026-12-18. Current week starts Monday 2026-12-14 (UTC).
const now = new Date('2026-12-18T12:00:00.000Z');

function at(date: string): Date {
  return new Date(`${date}T00:00:00.000Z`);
}

function app(
  portal: MetricsApplication['portal'],
  appliedAt: string,
  status: ApplicationStatus,
  transitions: Array<[ApplicationStatus, string]>,
): MetricsApplication {
  return {
    portal,
    appliedAt: at(appliedAt),
    status,
    transitions: transitions.map(([toStatus, date]) => ({
      toStatus,
      changedAt: at(date),
    })),
  };
}

const linkedinScreening = app('LINKEDIN', '2026-12-15', 'SCREENING', [
  ['APPLIED', '2026-12-15'],
  ['SCREENING', '2026-12-18'],
]);

const gupyRejectedEarly = app('GUPY', '2026-12-10', 'REJECTED', [
  ['APPLIED', '2026-12-10'],
  ['REJECTED', '2026-12-12'],
]);

const linkedinInterview = app('LINKEDIN', '2026-12-01', 'INTERVIEW', [
  ['APPLIED', '2026-12-01'],
  ['SCREENING', '2026-12-03'],
  ['INTERVIEW', '2026-12-08'],
]);

const otherApplied = app('OTHER', '2026-11-20', 'APPLIED', [['APPLIED', '2026-11-20']]);

const greenhouseOffer = app('GREENHOUSE', '2026-12-16', 'OFFER', [
  ['APPLIED', '2026-12-16'],
  ['SCREENING', '2026-12-16'],
  ['OFFER', '2026-12-17'],
]);

const dataset = [
  linkedinScreening,
  gupyRejectedEarly,
  linkedinInterview,
  otherApplied,
  greenhouseOffer,
];

describe('firstResponseAt', () => {
  it('returns the earliest transition into Screening or later, regardless of order', () => {
    const result = firstResponseAt([
      { toStatus: 'INTERVIEW', changedAt: new Date('2026-12-08T09:00:00Z') },
      { toStatus: 'SCREENING', changedAt: new Date('2026-12-03T09:00:00Z') },
      { toStatus: 'REJECTED', changedAt: new Date('2026-12-01T09:00:00Z') },
    ]);
    expect(result?.toISOString()).toBe('2026-12-03T09:00:00.000Z');
  });

  it('returns null when the application never moved past Applied', () => {
    expect(
      firstResponseAt([
        { toStatus: 'APPLIED', changedAt: new Date('2026-12-01T09:00:00Z') },
        { toStatus: 'REJECTED', changedAt: new Date('2026-12-02T09:00:00Z') },
      ]),
    ).toBeNull();
  });
});

describe('computeMetrics', () => {
  it('handles an empty pipeline without dividing by zero', () => {
    const metrics = computeMetrics([], now);
    expect(metrics.total).toBe(0);
    expect(metrics.responded).toBe(0);
    expect(metrics.responseRate).toBe(0);
    expect(metrics.avgDaysToFirstResponse).toBeNull();
    expect(metrics.byPortal).toEqual([]);
    expect(metrics.byStatus).toEqual({
      APPLIED: 0,
      SCREENING: 0,
      INTERVIEW: 0,
      OFFER: 0,
      REJECTED: 0,
    });
    expect(metrics.weekly).toHaveLength(8);
    expect(metrics.weekly.every((week) => week.count === 0)).toBe(true);
    expect(metrics.weekly[0]?.weekStart).toBe('2026-10-26');
    expect(metrics.weekly[7]?.weekStart).toBe('2026-12-14');
  });

  it('counts applications per status', () => {
    const metrics = computeMetrics(dataset, now);
    expect(metrics.total).toBe(5);
    expect(metrics.byStatus).toEqual({
      APPLIED: 1,
      SCREENING: 1,
      INTERVIEW: 1,
      OFFER: 1,
      REJECTED: 1,
    });
  });

  it('counts a response when the application ever reached Screening or later', () => {
    const metrics = computeMetrics(dataset, now);
    // linkedinScreening, linkedinInterview and greenhouseOffer responded.
    // gupyRejectedEarly was rejected straight from Applied.
    expect(metrics.responded).toBe(3);
    expect(metrics.responseRate).toBeCloseTo(0.6, 10);
  });

  it('averages days to the first response over responded applications only', () => {
    const metrics = computeMetrics(dataset, now);
    // 3 days (Screening) + 2 days (Screening) + 0 days (same-day Screening) = 5 / 3
    expect(metrics.avgDaysToFirstResponse).toBe(1.7);
  });

  it('returns null average when nobody ever responded', () => {
    const metrics = computeMetrics([gupyRejectedEarly, otherApplied], now);
    expect(metrics.responded).toBe(0);
    expect(metrics.avgDaysToFirstResponse).toBeNull();
  });

  it('computes response rate per portal, ordered by volume', () => {
    const metrics = computeMetrics(dataset, now);
    expect(metrics.byPortal).toEqual([
      { portal: 'LINKEDIN', total: 2, responded: 2, responseRate: 1 },
      { portal: 'GUPY', total: 1, responded: 0, responseRate: 0 },
      { portal: 'GREENHOUSE', total: 1, responded: 1, responseRate: 1 },
      { portal: 'OTHER', total: 1, responded: 0, responseRate: 0 },
    ]);
  });

  it('buckets applications by Monday-based weeks', () => {
    const metrics = computeMetrics(dataset, now, { weeks: 4 });
    expect(metrics.weekly).toEqual([
      { weekStart: '2026-11-23', count: 0 }, // otherApplied (Nov 20) is older than the window
      { weekStart: '2026-11-30', count: 1 }, // Dec 1
      { weekStart: '2026-12-07', count: 1 }, // Dec 10
      { weekStart: '2026-12-14', count: 2 }, // Dec 15 + Dec 16
    ]);
  });

  it('puts Sunday applications in the week that started the previous Monday', () => {
    const sunday = app('OTHER', '2026-12-13', 'APPLIED', [['APPLIED', '2026-12-13']]);
    const metrics = computeMetrics([sunday], now, { weeks: 2 });
    expect(metrics.weekly).toEqual([
      { weekStart: '2026-12-07', count: 1 },
      { weekStart: '2026-12-14', count: 0 },
    ]);
  });

  it('defaults to an 8 week window ending in the current week', () => {
    const metrics = computeMetrics(dataset, now);
    expect(metrics.weekly).toHaveLength(8);
    // weeks: Oct 26, Nov 2, Nov 9, Nov 16, Nov 23, Nov 30, Dec 7, Dec 14
    expect(metrics.weekly.map((week) => week.count)).toEqual([0, 0, 0, 1, 0, 1, 1, 2]);
    expect(metrics.weekly[7]?.weekStart).toBe('2026-12-14');
  });

  it('clamps a response recorded before the applied date to zero days', () => {
    const odd = app('OTHER', '2026-12-10', 'SCREENING', [
      ['APPLIED', '2026-12-10'],
      ['SCREENING', '2026-12-05'],
    ]);
    const metrics = computeMetrics([odd], now);
    expect(metrics.avgDaysToFirstResponse).toBe(0);
  });

  it('baseline arithmetic sanity for week start', () => {
    expect(addDays(at('2026-12-14'), -49).toISOString().slice(0, 10)).toBe('2026-10-26');
  });
});
