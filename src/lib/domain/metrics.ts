import { MS_PER_DAY, addDays, formatDateOnly, startOfUtcWeek } from './dates';
import { PORTALS, type Portal } from './portal';
import {
  APPLICATION_STATUSES,
  isResponseStatus,
  type ApplicationStatus,
} from './status';

export type MetricsApplication = {
  portal: Portal;
  appliedAt: Date;
  status: ApplicationStatus;
  transitions: ReadonlyArray<{ toStatus: ApplicationStatus; changedAt: Date }>;
};

export type PortalMetrics = {
  portal: Portal;
  total: number;
  responded: number;
  /** 0..1 */
  responseRate: number;
};

export type WeeklyPoint = {
  /** Monday of the week, "YYYY-MM-DD" (UTC). */
  weekStart: string;
  count: number;
};

export type FunnelMetrics = {
  total: number;
  byStatus: Record<ApplicationStatus, number>;
  responded: number;
  /** 0..1 — responded / total */
  responseRate: number;
  /** Mean days from appliedAt to the first response, one decimal. Null when nobody responded. */
  avgDaysToFirstResponse: number | null;
  byPortal: PortalMetrics[];
  weekly: WeeklyPoint[];
};

export const DEFAULT_WEEKS = 8;

/** First moment the company responded (reached Screening or later), if ever. */
export function firstResponseAt(
  transitions: ReadonlyArray<{ toStatus: ApplicationStatus; changedAt: Date }>,
): Date | null {
  let first: Date | null = null;
  for (const transition of transitions) {
    if (!isResponseStatus(transition.toStatus)) continue;
    if (!first || transition.changedAt.getTime() < first.getTime()) {
      first = transition.changedAt;
    }
  }
  return first;
}

function roundOneDecimal(value: number): number {
  return Math.round(value * 10) / 10;
}

export function computeMetrics(
  applications: readonly MetricsApplication[],
  now: Date,
  options: { weeks?: number } = {},
): FunnelMetrics {
  const weeks = Math.max(1, options.weeks ?? DEFAULT_WEEKS);

  const byStatus = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0])) as Record<
    ApplicationStatus,
    number
  >;

  const portalTotals = new Map<Portal, { total: number; responded: number }>();
  for (const portal of PORTALS) portalTotals.set(portal, { total: 0, responded: 0 });

  const currentWeekStart = startOfUtcWeek(now);
  const weekStarts = Array.from({ length: weeks }, (_, index) =>
    addDays(currentWeekStart, -(weeks - 1 - index) * 7),
  );
  const weeklyCounts = new Map<number, number>(weekStarts.map((week) => [week.getTime(), 0]));

  let responded = 0;
  let responseDaysTotal = 0;

  for (const application of applications) {
    byStatus[application.status] += 1;

    const responseAt = firstResponseAt(application.transitions);
    const portalBucket = portalTotals.get(application.portal) ?? { total: 0, responded: 0 };
    portalBucket.total += 1;

    if (responseAt) {
      responded += 1;
      portalBucket.responded += 1;
      responseDaysTotal += Math.max(
        0,
        (responseAt.getTime() - application.appliedAt.getTime()) / MS_PER_DAY,
      );
    }
    portalTotals.set(application.portal, portalBucket);

    const weekKey = startOfUtcWeek(application.appliedAt).getTime();
    if (weeklyCounts.has(weekKey)) {
      weeklyCounts.set(weekKey, (weeklyCounts.get(weekKey) ?? 0) + 1);
    }
  }

  const total = applications.length;

  const byPortal: PortalMetrics[] = PORTALS.map((portal) => {
    const bucket = portalTotals.get(portal) ?? { total: 0, responded: 0 };
    return {
      portal,
      total: bucket.total,
      responded: bucket.responded,
      responseRate: bucket.total === 0 ? 0 : bucket.responded / bucket.total,
    };
  })
    .filter((entry) => entry.total > 0)
    .sort((a, b) => b.total - a.total || PORTALS.indexOf(a.portal) - PORTALS.indexOf(b.portal));

  const weekly: WeeklyPoint[] = weekStarts.map((week) => ({
    weekStart: formatDateOnly(week),
    count: weeklyCounts.get(week.getTime()) ?? 0,
  }));

  return {
    total,
    byStatus,
    responded,
    responseRate: total === 0 ? 0 : responded / total,
    avgDaysToFirstResponse: responded === 0 ? null : roundOneDecimal(responseDaysTotal / responded),
    byPortal,
    weekly,
  };
}
