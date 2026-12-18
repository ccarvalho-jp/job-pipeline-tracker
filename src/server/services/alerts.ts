import 'server-only';

import {
  followUpAlertMessage,
  staleAlertMessage,
  type AlertType,
} from '@/lib/domain/alerts';
import { daysWithoutMovement, isStale } from '@/lib/domain/stale';
import { ACTIVE_STATUSES } from '@/lib/domain/status';
import { prisma } from '@/server/db';
import { buildAlertDigest } from '@/server/email/digest';
import { appBaseUrl, isEmailConfigured, createResendSender, type EmailSender } from '@/server/email/provider';

export type AlertItem = {
  id: string;
  type: AlertType;
  message: string;
  generatedAt: string;
  applicationId: string;
  company: string;
  role: string;
  followUpId: string | null;
  followUpDueAt: string | null;
  emailedAt: string | null;
  emailError: string | null;
};

export type GenerationSummary = {
  generated: number;
  resolved: number;
};

export type EmailDeliverySummary = {
  configured: boolean;
  sent: number;
  failed: number;
};

export type AlertRunSummary = {
  users: number;
  generated: number;
  resolved: number;
  email: EmailDeliverySummary;
};

export async function listActiveAlerts(
  userId: string,
  now: Date = new Date(),
): Promise<AlertItem[]> {
  void now;
  const rows = await prisma.alert.findMany({
    where: { userId, resolvedAt: null },
    orderBy: { generatedAt: 'desc' },
    select: {
      id: true,
      type: true,
      message: true,
      generatedAt: true,
      applicationId: true,
      followUpId: true,
      emailedAt: true,
      emailError: true,
      application: { select: { company: true, role: true } },
      followUp: { select: { dueAt: true } },
    },
  });

  return rows
    .map((row) => ({
      id: row.id,
      type: row.type,
      message: row.message,
      generatedAt: row.generatedAt.toISOString(),
      applicationId: row.applicationId,
      company: row.application.company,
      role: row.application.role,
      followUpId: row.followUpId,
      followUpDueAt: row.followUp?.dueAt.toISOString() ?? null,
      emailedAt: row.emailedAt?.toISOString() ?? null,
      emailError: row.emailError,
    }))
    .sort((a, b) => {
      if (a.type !== b.type) return a.type === 'FOLLOW_UP' ? -1 : 1;
      return b.generatedAt.localeCompare(a.generatedAt);
    });
}

/**
 * Creates/refreshes alerts for one user:
 *  - STALE: active application with no status change for >= 14 days
 *  - FOLLOW_UP: reminder that is due and not done
 * Idempotent: re-running refreshes message/generatedAt but keeps emailedAt for
 * alerts that were already emailed and still open.
 */
export async function generateAlertsForUser(
  userId: string,
  now: Date = new Date(),
): Promise<GenerationSummary> {
  let generated = 0;
  let resolved = 0;

  const applications = await prisma.application.findMany({
    where: { userId, status: { in: [...ACTIVE_STATUSES] } },
    select: {
      id: true,
      company: true,
      role: true,
      status: true,
      createdAt: true,
      transitions: {
        orderBy: { changedAt: 'desc' },
        take: 1,
        select: { changedAt: true },
      },
      alerts: {
        where: { type: 'STALE' },
        select: { id: true, resolvedAt: true },
      },
    },
  });

  const staleApplicationIds = new Set<string>();

  for (const application of applications) {
    const lastChange = application.transitions[0]?.changedAt ?? application.createdAt;
    if (!isStale(application.status, lastChange, now)) continue;

    staleApplicationIds.add(application.id);
    const message = staleAlertMessage({
      company: application.company,
      role: application.role,
      days: daysWithoutMovement(lastChange, now),
    });
    const existing = application.alerts[0];

    if (!existing) {
      await prisma.alert.create({
        data: {
          userId,
          applicationId: application.id,
          type: 'STALE',
          staleKey: application.id,
          message,
          generatedAt: now,
        },
      });
      generated += 1;
      continue;
    }

    const wasResolved = existing.resolvedAt !== null;
    await prisma.alert.update({
      where: { id: existing.id },
      data: {
        message,
        generatedAt: now,
        resolvedAt: null,
        ...(wasResolved ? { emailedAt: null, emailError: null } : {}),
      },
    });
    if (wasResolved) generated += 1;
  }

  // Close stale alerts whose application moved on (or is no longer stale).
  const openStaleAlerts = await prisma.alert.findMany({
    where: { userId, type: 'STALE', resolvedAt: null },
    select: { id: true, applicationId: true },
  });
  for (const alert of openStaleAlerts) {
    if (!staleApplicationIds.has(alert.applicationId)) {
      await prisma.alert.update({ where: { id: alert.id }, data: { resolvedAt: now } });
      resolved += 1;
    }
  }

  const dueFollowUps = await prisma.followUp.findMany({
    where: {
      application: { userId },
      doneAt: null,
      dueAt: { lte: now },
    },
    select: {
      id: true,
      applicationId: true,
      application: { select: { company: true, role: true } },
      alert: { select: { id: true, resolvedAt: true } },
    },
  });

  for (const followUp of dueFollowUps) {
    const message = followUpAlertMessage({
      company: followUp.application.company,
      role: followUp.application.role,
    });

    if (!followUp.alert) {
      await prisma.alert.create({
        data: {
          userId,
          applicationId: followUp.applicationId,
          followUpId: followUp.id,
          type: 'FOLLOW_UP',
          message,
          generatedAt: now,
        },
      });
      generated += 1;
      continue;
    }

    const wasResolved = followUp.alert.resolvedAt !== null;
    await prisma.alert.update({
      where: { id: followUp.alert.id },
      data: {
        message,
        generatedAt: now,
        resolvedAt: null,
        ...(wasResolved ? { emailedAt: null, emailError: null } : {}),
      },
    });
    if (wasResolved) generated += 1;
  }

  return { generated, resolved };
}

/**
 * Sends one digest per user with open, not-yet-emailed alerts. When no email
 * provider is configured it does nothing — alerts stay on the dashboard.
 */
export async function deliverAlertEmails(
  options: { now?: Date; userId?: string; sender?: EmailSender | null } = {},
): Promise<EmailDeliverySummary> {
  const now = options.now ?? new Date();

  let sender: EmailSender | null;
  if (options.sender !== undefined) {
    sender = options.sender;
  } else {
    sender = isEmailConfigured() ? createResendSender() : null;
  }

  if (!sender) {
    return { configured: false, sent: 0, failed: 0 };
  }

  const users = await prisma.user.findMany({
    where: {
      ...(options.userId ? { id: options.userId } : {}),
      alerts: { some: { resolvedAt: null, emailedAt: null } },
    },
    select: {
      id: true,
      name: true,
      email: true,
      alerts: {
        where: { resolvedAt: null, emailedAt: null },
        orderBy: { generatedAt: 'asc' },
        select: { id: true, type: true, message: true },
      },
    },
  });

  let sent = 0;
  let failed = 0;

  for (const user of users) {
    if (user.alerts.length === 0) continue;

    const digest = buildAlertDigest({
      userName: user.name,
      alerts: user.alerts.map((alert) => ({ type: alert.type, message: alert.message })),
      dashboardUrl: `${appBaseUrl()}/app`,
    });
    const alertIds = user.alerts.map((alert) => alert.id);

    try {
      await sender({ to: user.email, ...digest });
      await prisma.alert.updateMany({
        where: { id: { in: alertIds } },
        data: { emailedAt: now, emailError: null },
      });
      sent += 1;
    } catch (error) {
      failed += 1;
      const message =
        error instanceof Error ? error.message.slice(0, 500) : 'Unknown email delivery error';
      await prisma.alert.updateMany({
        where: { id: { in: alertIds } },
        data: { emailError: message },
      });
    }
  }

  return { configured: true, sent, failed };
}

/** Daily job: refresh alerts for every user (or one user) and send digests. */
export async function runDailyAlerts(
  options: { now?: Date; userId?: string; sender?: EmailSender | null } = {},
): Promise<AlertRunSummary> {
  const now = options.now ?? new Date();

  const userIds = options.userId
    ? [options.userId]
    : (await prisma.user.findMany({ select: { id: true } })).map((user) => user.id);

  let generated = 0;
  let resolved = 0;
  for (const userId of userIds) {
    const summary = await generateAlertsForUser(userId, now);
    generated += summary.generated;
    resolved += summary.resolved;
  }

  const email = await deliverAlertEmails({
    now,
    ...(options.userId ? { userId: options.userId } : {}),
    ...(options.sender !== undefined ? { sender: options.sender } : {}),
  });

  return { users: userIds.length, generated, resolved, email };
}
