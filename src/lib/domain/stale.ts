import { MS_PER_DAY } from './dates';
import { isActiveStatus, type ApplicationStatus } from './status';

/** An active application with no status change for this many days is stale. */
export const STALE_AFTER_DAYS = 14;

/**
 * Stale means: still in an active stage (Applied, Screening, Interview) and
 * the last status change is at least 14 days old. Offers and rejections are
 * final, so they never go stale.
 */
export function isStale(
  status: ApplicationStatus,
  lastStatusChangeAt: Date,
  now: Date,
  thresholdDays: number = STALE_AFTER_DAYS,
): boolean {
  if (!isActiveStatus(status)) return false;
  return now.getTime() - lastStatusChangeAt.getTime() >= thresholdDays * MS_PER_DAY;
}

export function daysWithoutMovement(lastStatusChangeAt: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - lastStatusChangeAt.getTime()) / MS_PER_DAY));
}
