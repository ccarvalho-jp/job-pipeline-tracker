import 'server-only';

import type { Prisma } from '@prisma/client';

import { formatDateOnly, parseDateOnly } from '@/lib/domain/dates';
import { daysWithoutMovement, isStale } from '@/lib/domain/stale';
import {
  evaluateTransition,
  type ApplicationStatus,
} from '@/lib/domain/status';
import type { Portal } from '@/lib/domain/portal';
import type {
  ApplicationCreateInput,
  ApplicationUpdateInput,
  StatusChangeInput,
} from '@/lib/validation/applications';
import { prisma } from '@/server/db';
import { AppError, notFound, validationError } from '@/server/errors';

export type ApplicationSummary = {
  id: string;
  company: string;
  role: string;
  portal: Portal;
  url: string | null;
  stack: string | null;
  salary: string | null;
  /** "YYYY-MM-DD" */
  appliedAt: string;
  status: ApplicationStatus;
  notes: string | null;
  resumeVersionId: string | null;
  resumeVersionName: string | null;
  /** ISO timestamp of the latest status transition */
  lastStatusChangeAt: string;
  stale: boolean;
  staleDays: number;
  createdAt: string;
  updatedAt: string;
};

export type TransitionItem = {
  id: string;
  fromStatus: ApplicationStatus | null;
  toStatus: ApplicationStatus;
  changedAt: string;
};

export type FollowUpItem = {
  id: string;
  dueAt: string;
  note: string | null;
  doneAt: string | null;
  createdAt: string;
};

export type ResumeRef = {
  id: string;
  name: string;
  fileName: string;
  sizeBytes: number;
  createdAt: string;
};

export type ApplicationDetail = ApplicationSummary & {
  transitions: TransitionItem[];
  followUps: FollowUpItem[];
  resumeVersion: ResumeRef | null;
};

const summaryInclude = {
  transitions: { orderBy: { changedAt: 'desc' }, take: 1, select: { changedAt: true } },
  resumeVersion: { select: { id: true, name: true } },
} satisfies Prisma.ApplicationInclude;

const detailInclude = {
  transitions: {
    orderBy: [{ changedAt: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, fromStatus: true, toStatus: true, changedAt: true },
  },
  followUps: {
    orderBy: [{ dueAt: 'asc' }, { createdAt: 'asc' }],
    select: { id: true, dueAt: true, note: true, doneAt: true, createdAt: true },
  },
  resumeVersion: {
    select: { id: true, name: true, fileName: true, sizeBytes: true, createdAt: true },
  },
} satisfies Prisma.ApplicationInclude;

type SummaryRow = Prisma.ApplicationGetPayload<{ include: typeof summaryInclude }>;
type DetailRow = Prisma.ApplicationGetPayload<{ include: typeof detailInclude }>;

function toSummary(row: SummaryRow, now: Date): ApplicationSummary {
  const lastChange = row.transitions[0]?.changedAt ?? row.createdAt;
  return {
    id: row.id,
    company: row.company,
    role: row.role,
    portal: row.portal,
    url: row.url,
    stack: row.stack,
    salary: row.salary,
    appliedAt: formatDateOnly(row.appliedAt),
    status: row.status,
    notes: row.notes,
    resumeVersionId: row.resumeVersionId,
    resumeVersionName: row.resumeVersion?.name ?? null,
    lastStatusChangeAt: lastChange.toISOString(),
    stale: isStale(row.status, lastChange, now),
    staleDays: daysWithoutMovement(lastChange, now),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toDetail(row: DetailRow, now: Date): ApplicationDetail {
  const lastChange = row.transitions[row.transitions.length - 1]?.changedAt ?? row.createdAt;
  return {
    id: row.id,
    company: row.company,
    role: row.role,
    portal: row.portal,
    url: row.url,
    stack: row.stack,
    salary: row.salary,
    appliedAt: formatDateOnly(row.appliedAt),
    status: row.status,
    notes: row.notes,
    resumeVersionId: row.resumeVersionId,
    resumeVersionName: row.resumeVersion?.name ?? null,
    lastStatusChangeAt: lastChange.toISOString(),
    stale: isStale(row.status, lastChange, now),
    staleDays: daysWithoutMovement(lastChange, now),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    transitions: row.transitions.map((transition) => ({
      id: transition.id,
      fromStatus: transition.fromStatus,
      toStatus: transition.toStatus,
      changedAt: transition.changedAt.toISOString(),
    })),
    followUps: row.followUps.map((followUp) => ({
      id: followUp.id,
      dueAt: followUp.dueAt.toISOString(),
      note: followUp.note,
      doneAt: followUp.doneAt?.toISOString() ?? null,
      createdAt: followUp.createdAt.toISOString(),
    })),
    resumeVersion: row.resumeVersion
      ? {
          id: row.resumeVersion.id,
          name: row.resumeVersion.name,
          fileName: row.resumeVersion.fileName,
          sizeBytes: row.resumeVersion.sizeBytes,
          createdAt: row.resumeVersion.createdAt.toISOString(),
        }
      : null,
  };
}

function parseAppliedAt(value: string): Date {
  const parsed = parseDateOnly(value);
  if (!parsed) throw validationError('Use a valid applied date (YYYY-MM-DD).');
  return parsed;
}

async function assertOwnedResume(userId: string, resumeVersionId: string): Promise<void> {
  const resume = await prisma.resumeVersion.findFirst({
    where: { id: resumeVersionId, userId },
    select: { id: true },
  });
  if (!resume) {
    // Same message whether the resume belongs to someone else or does not exist.
    throw validationError('Resume version not found.');
  }
}

export async function listApplications(
  userId: string,
  now: Date = new Date(),
): Promise<ApplicationSummary[]> {
  const rows = await prisma.application.findMany({
    where: { userId },
    include: summaryInclude,
    orderBy: [{ appliedAt: 'desc' }, { createdAt: 'desc' }],
  });
  return rows.map((row) => toSummary(row, now));
}

export async function getApplication(
  userId: string,
  id: string,
  now: Date = new Date(),
): Promise<ApplicationDetail> {
  const row = await prisma.application.findFirst({
    where: { id, userId },
    include: detailInclude,
  });
  if (!row) throw notFound('Application not found.');
  return toDetail(row, now);
}

export async function createApplication(
  userId: string,
  input: ApplicationCreateInput,
  now: Date = new Date(),
): Promise<ApplicationDetail> {
  if (input.resumeVersionId) {
    await assertOwnedResume(userId, input.resumeVersionId);
  }

  const appliedAt = parseAppliedAt(input.appliedAt);

  const created = await prisma.application.create({
    data: {
      userId,
      company: input.company,
      role: input.role,
      portal: input.portal,
      url: input.url ?? null,
      stack: input.stack ?? null,
      salary: input.salary ?? null,
      appliedAt,
      status: input.status,
      notes: input.notes ?? null,
      resumeVersionId: input.resumeVersionId ?? null,
      // The initial status counts as a status event at the applied date, so
      // "stale" is measured from when the application actually started.
      transitions: {
        create: { fromStatus: null, toStatus: input.status, changedAt: appliedAt },
      },
    },
    select: { id: true },
  });

  return getApplication(userId, created.id, now);
}

export async function updateApplication(
  userId: string,
  id: string,
  input: ApplicationUpdateInput,
  now: Date = new Date(),
): Promise<ApplicationDetail> {
  const existing = await prisma.application.findFirst({
    where: { id, userId },
    select: { id: true },
  });
  if (!existing) throw notFound('Application not found.');

  const data: Prisma.ApplicationUpdateInput = {};

  if (input.company !== undefined) data.company = input.company;
  if (input.role !== undefined) data.role = input.role;
  if (input.portal !== undefined) data.portal = input.portal;
  if (input.url !== undefined) data.url = input.url;
  if (input.stack !== undefined) data.stack = input.stack;
  if (input.salary !== undefined) data.salary = input.salary;
  if (input.notes !== undefined) data.notes = input.notes;

  const appliedAt = input.appliedAt !== undefined ? parseAppliedAt(input.appliedAt) : null;
  if (appliedAt) data.appliedAt = appliedAt;

  if (input.resumeVersionId !== undefined) {
    if (input.resumeVersionId) {
      await assertOwnedResume(userId, input.resumeVersionId);
    }
    data.resumeVersion = input.resumeVersionId
      ? { connect: { id: input.resumeVersionId } }
      : { disconnect: true };
  }

  if (appliedAt) {
    // Keep the initial transition aligned with a corrected applied date.
    await prisma.$transaction([
      prisma.application.update({ where: { id: existing.id }, data }),
      prisma.statusTransition.updateMany({
        where: { applicationId: existing.id, fromStatus: null },
        data: { changedAt: appliedAt },
      }),
    ]);
  } else {
    await prisma.application.update({ where: { id: existing.id }, data });
  }

  return getApplication(userId, id, now);
}

export async function deleteApplication(userId: string, id: string): Promise<void> {
  const result = await prisma.application.deleteMany({ where: { id, userId } });
  if (result.count === 0) throw notFound('Application not found.');
}

export async function changeApplicationStatus(
  userId: string,
  id: string,
  input: StatusChangeInput,
  now: Date = new Date(),
): Promise<ApplicationDetail> {
  const existing = await prisma.application.findFirst({
    where: { id, userId },
    select: { id: true, status: true },
  });
  if (!existing) throw notFound('Application not found.');

  const decision = evaluateTransition(existing.status, input.status, {
    reopen: input.reopen === true,
  });

  if (!decision.ok) {
    if (decision.code === 'REOPEN_REQUIRED') {
      throw new AppError('REOPEN_REQUIRED', decision.message, 409);
    }
    throw new AppError(decision.code, decision.message, 422);
  }

  await prisma.$transaction([
    prisma.application.update({ where: { id: existing.id }, data: { status: input.status } }),
    prisma.statusTransition.create({
      data: {
        applicationId: existing.id,
        fromStatus: existing.status,
        toStatus: input.status,
        changedAt: now,
      },
    }),
    // The application moved, so it is no longer stale.
    prisma.alert.updateMany({
      where: { applicationId: existing.id, type: 'STALE', resolvedAt: null },
      data: { resolvedAt: now },
    }),
  ]);

  return getApplication(userId, id, now);
}
