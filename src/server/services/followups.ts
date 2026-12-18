import 'server-only';

import type { FollowUpCreateInput } from '@/lib/validation/applications';
import { prisma } from '@/server/db';
import { notFound } from '@/server/errors';

import type { FollowUpItem } from './applications';

export type UpcomingFollowUp = FollowUpItem & {
  applicationId: string;
  company: string;
  role: string;
};

const followUpSelect = {
  id: true,
  dueAt: true,
  note: true,
  doneAt: true,
  createdAt: true,
} as const;

function toItem(row: {
  id: string;
  dueAt: Date;
  note: string | null;
  doneAt: Date | null;
  createdAt: Date;
}): FollowUpItem {
  return {
    id: row.id,
    dueAt: row.dueAt.toISOString(),
    note: row.note,
    doneAt: row.doneAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function createFollowUp(
  userId: string,
  applicationId: string,
  input: FollowUpCreateInput,
): Promise<FollowUpItem> {
  const application = await prisma.application.findFirst({
    where: { id: applicationId, userId },
    select: { id: true },
  });
  if (!application) throw notFound('Application not found.');

  const row = await prisma.followUp.create({
    data: {
      applicationId: application.id,
      dueAt: new Date(input.dueAt),
      note: input.note ?? null,
    },
    select: followUpSelect,
  });
  return toItem(row);
}

export async function setFollowUpDone(
  userId: string,
  followUpId: string,
  done: boolean,
  now: Date = new Date(),
): Promise<FollowUpItem> {
  const existing = await prisma.followUp.findFirst({
    where: { id: followUpId, application: { userId } },
    select: { id: true },
  });
  if (!existing) throw notFound('Follow-up not found.');

  await prisma.$transaction([
    prisma.followUp.update({
      where: { id: existing.id },
      data: { doneAt: done ? now : null },
    }),
    // Completing a reminder resolves its alert. Reopening the reminder lets
    // the next alerts run reopen the alert (with emailedAt reset).
    ...(done
      ? [
          prisma.alert.updateMany({
            where: { followUpId: existing.id, resolvedAt: null },
            data: { resolvedAt: now },
          }),
        ]
      : []),
  ]);

  const row = await prisma.followUp.findUniqueOrThrow({
    where: { id: existing.id },
    select: followUpSelect,
  });
  return toItem(row);
}

export async function deleteFollowUp(userId: string, followUpId: string): Promise<void> {
  const result = await prisma.followUp.deleteMany({
    where: { id: followUpId, application: { userId } },
  });
  if (result.count === 0) throw notFound('Follow-up not found.');
}

/** Reminders that are not done yet and not due — shown as "Upcoming" on the dashboard. */
export async function listUpcomingFollowUps(
  userId: string,
  now: Date = new Date(),
): Promise<UpcomingFollowUp[]> {
  const rows = await prisma.followUp.findMany({
    where: {
      application: { userId },
      doneAt: null,
      dueAt: { gt: now },
    },
    orderBy: { dueAt: 'asc' },
    select: {
      ...followUpSelect,
      applicationId: true,
      application: { select: { company: true, role: true } },
    },
  });

  return rows.map((row) => ({
    ...toItem(row),
    applicationId: row.applicationId,
    company: row.application.company,
    role: row.application.role,
  }));
}
