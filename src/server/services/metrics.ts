import 'server-only';

import { computeMetrics, type FunnelMetrics } from '@/lib/domain/metrics';
import { prisma } from '@/server/db';
import { isEmailConfigured } from '@/server/email/provider';

import { listActiveAlerts, type AlertItem } from './alerts';
import { listUpcomingFollowUps, type UpcomingFollowUp } from './followups';

export type DashboardData = {
  metrics: FunnelMetrics;
  alerts: AlertItem[];
  upcomingFollowUps: UpcomingFollowUp[];
  activeCount: number;
  staleCount: number;
  emailConfigured: boolean;
};

export async function getMetrics(userId: string, now: Date = new Date()): Promise<FunnelMetrics> {
  const rows = await prisma.application.findMany({
    where: { userId },
    select: {
      portal: true,
      appliedAt: true,
      status: true,
      transitions: { select: { toStatus: true, changedAt: true } },
    },
  });

  return computeMetrics(rows, now);
}

export async function getDashboardData(
  userId: string,
  now: Date = new Date(),
): Promise<DashboardData> {
  const [metrics, alerts, upcomingFollowUps] = await Promise.all([
    getMetrics(userId, now),
    listActiveAlerts(userId, now),
    listUpcomingFollowUps(userId, now),
  ]);

  const activeCount =
    metrics.byStatus.APPLIED + metrics.byStatus.SCREENING + metrics.byStatus.INTERVIEW;

  return {
    metrics,
    alerts,
    upcomingFollowUps,
    activeCount,
    staleCount: alerts.filter((alert) => alert.type === 'STALE').length,
    emailConfigured: isEmailConfigured(),
  };
}