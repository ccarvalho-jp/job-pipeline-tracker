import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { addDays, formatDateOnly } from '@/lib/domain/dates';
import type { ApplicationCreateInput } from '@/lib/validation/applications';
import {
  changeApplicationStatus,
  createApplication,
  deleteApplication,
  getApplication,
  listApplications,
  updateApplication,
} from '@/server/services/applications';
import { AppError } from '@/server/errors';
import { createResume } from '@/server/services/resumes';

import { resetDatabase, testDb } from './db';

const PDF = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF\n');

function daysAgo(days: number): string {
  return formatDateOnly(addDays(new Date(), -days));
}

function baseInput(overrides: Partial<ApplicationCreateInput> = {}): ApplicationCreateInput {
  return {
    company: 'Kestrel Cloud',
    role: 'Senior Backend Engineer',
    portal: 'LINKEDIN',
    url: 'https://www.linkedin.com/jobs/view/123',
    stack: 'TypeScript, Node.js, PostgreSQL',
    salary: 'R$ 12.000 – R$ 15.000',
    appliedAt: daysAgo(3),
    status: 'APPLIED',
    notes: 'Recruiter reached out.',
    resumeVersionId: null,
    ...overrides,
  };
}

async function makeUser(email: string, name = 'Test User') {
  return testDb.user.create({ data: { name, email, passwordHash: 'hash' } });
}

async function makeResume(userId: string, name = 'Backend · v1') {
  return createResume(userId, {
    name,
    fileName: 'backend-v1.pdf',
    mimeType: 'application/pdf',
    data: PDF,
  });
}

async function expectAppError(promise: Promise<unknown>, code: string, status: number) {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(AppError);
  expect((error as AppError).code).toBe(code);
  expect((error as AppError).status).toBe(status);
}

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

describe('applications service — CRUD', () => {
  it('creates an application with its initial transition at the applied date', async () => {
    const user = await makeUser('a@example.com');

    const created = await createApplication(user.id, baseInput());

    expect(created).toMatchObject({
      company: 'Kestrel Cloud',
      role: 'Senior Backend Engineer',
      portal: 'LINKEDIN',
      status: 'APPLIED',
      stale: false,
      resumeVersion: null,
    });
    expect(created.transitions).toHaveLength(1);
    expect(created.transitions[0]).toMatchObject({
      fromStatus: null,
      toStatus: 'APPLIED',
      changedAt: `${daysAgo(3)}T00:00:00.000Z`,
    });
    expect(created.appliedAt).toBe(daysAgo(3));
  });

  it('treats an application created as Screening as already answered', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, baseInput({ status: 'SCREENING' }));

    expect(created.transitions.map((t) => t.toStatus)).toEqual(['SCREENING']);
  });

  it('flags an old, untouched application as stale', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, baseInput({ appliedAt: daysAgo(20) }));

    expect(created.stale).toBe(true);
    expect(created.staleDays).toBe(20);
  });

  it('never flags a closed application as stale', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(
      user.id,
      baseInput({ appliedAt: daysAgo(60), status: 'REJECTED' }),
    );
    expect(created.stale).toBe(false);
  });

  it('links only a resume version that belongs to the same user', async () => {
    const alice = await makeUser('alice@example.com');
    const bob = await makeUser('bob@example.com');
    const aliceResume = await makeResume(alice.id);

    await expectAppError(
      createApplication(bob.id, baseInput({ resumeVersionId: aliceResume.id })),
      'VALIDATION_ERROR',
      422,
    );

    const created = await createApplication(alice.id, baseInput({ resumeVersionId: aliceResume.id }));
    expect(created.resumeVersion).toMatchObject({ id: aliceResume.id, name: 'Backend · v1' });
  });

  it('updates editable fields, clears optional ones with null and unlinks the resume', async () => {
    const user = await makeUser('a@example.com');
    const resume = await makeResume(user.id);
    const created = await createApplication(user.id, baseInput({ resumeVersionId: resume.id }));

    const updated = await updateApplication(user.id, created.id, {
      company: 'Northstar Labs',
      salary: null,
      url: null,
      notes: null,
      resumeVersionId: null,
    });

    expect(updated).toMatchObject({
      company: 'Northstar Labs',
      role: 'Senior Backend Engineer',
      salary: null,
      url: null,
      notes: null,
      resumeVersionId: null,
      resumeVersion: null,
    });
  });

  it('keeps the initial transition aligned when the applied date is corrected', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, baseInput({ appliedAt: daysAgo(3) }));

    const updated = await updateApplication(user.id, created.id, { appliedAt: daysAgo(30) });

    expect(updated.transitions).toHaveLength(1);
    expect(updated.transitions[0]?.changedAt).toBe(`${daysAgo(30)}T00:00:00.000Z`);
    expect(updated.stale).toBe(true);
  });

  it('deletes the application and its history', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, baseInput());

    await deleteApplication(user.id, created.id);

    expect(await testDb.application.count()).toBe(0);
    expect(await testDb.statusTransition.count()).toBe(0);
    await expectAppError(getApplication(user.id, created.id), 'NOT_FOUND', 404);
  });
});

describe('applications service — status transitions', () => {
  it('moves a card, records the transition timestamp and updates the last change', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, baseInput());
    const now = new Date('2026-12-18T12:00:00.000Z');

    const moved = await changeApplicationStatus(user.id, created.id, { status: 'SCREENING' }, now);

    expect(moved.status).toBe('SCREENING');
    expect(moved.lastStatusChangeAt).toBe(now.toISOString());
    expect(moved.transitions.map((t) => [t.fromStatus, t.toStatus])).toEqual([
      [null, 'APPLIED'],
      ['APPLIED', 'SCREENING'],
    ]);
    expect(moved.transitions[1]?.changedAt).toBe(now.toISOString());
    expect(moved.stale).toBe(false);
  });

  it('allows corrections between active stages and direct rejection', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, baseInput());

    await changeApplicationStatus(user.id, created.id, { status: 'INTERVIEW' });
    const corrected = await changeApplicationStatus(user.id, created.id, { status: 'SCREENING' });
    expect(corrected.transitions.map((t) => t.toStatus)).toEqual([
      'APPLIED',
      'INTERVIEW',
      'SCREENING',
    ]);

    const rejected = await changeApplicationStatus(user.id, created.id, { status: 'REJECTED' });
    expect(rejected.status).toBe('REJECTED');
  });

  it('rejects a no-op move with SAME_STATUS (422)', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, baseInput());

    await expectAppError(
      changeApplicationStatus(user.id, created.id, { status: 'APPLIED' }),
      'SAME_STATUS',
      422,
    );
    expect(await testDb.statusTransition.count()).toBe(1);
  });

  it('requires an explicit reopen to leave Offer or Rejected', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, baseInput({ status: 'OFFER' }));

    await expectAppError(
      changeApplicationStatus(user.id, created.id, { status: 'SCREENING' }),
      'REOPEN_REQUIRED',
      409,
    );
    expect((await getApplication(user.id, created.id)).status).toBe('OFFER');

    const reopened = await changeApplicationStatus(user.id, created.id, {
      status: 'SCREENING',
      reopen: true,
    });
    expect(reopened.status).toBe('SCREENING');
    expect(reopened.transitions.at(-1)).toMatchObject({
      fromStatus: 'OFFER',
      toStatus: 'SCREENING',
    });
  });

  it('lets a final decision change between Offer and Rejected without reopening', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, baseInput({ status: 'OFFER' }));

    const declined = await changeApplicationStatus(user.id, created.id, { status: 'REJECTED' });
    expect(declined.status).toBe('REJECTED');
  });

  it('resolves the open stale alert when the application moves', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, baseInput({ appliedAt: daysAgo(20) }));
    const alert = await testDb.alert.create({
      data: {
        userId: user.id,
        applicationId: created.id,
        type: 'STALE',
        staleKey: created.id,
        message: 'stale',
      },
    });

    await changeApplicationStatus(user.id, created.id, { status: 'SCREENING' });

    const updated = await testDb.alert.findUniqueOrThrow({ where: { id: alert.id } });
    expect(updated.resolvedAt).not.toBeNull();
  });
});

describe('applications service — multi-user isolation', () => {
  it('shows each user only their own applications', async () => {
    const alice = await makeUser('alice@example.com');
    const bob = await makeUser('bob@example.com');
    await createApplication(alice.id, baseInput({ company: 'Alice Co' }));
    await createApplication(bob.id, baseInput({ company: 'Bob Co' }));

    const aliceList = await listApplications(alice.id);
    const bobList = await listApplications(bob.id);

    expect(aliceList.map((app) => app.company)).toEqual(['Alice Co']);
    expect(bobList.map((app) => app.company)).toEqual(['Bob Co']);
  });

  it('returns 404 when user B tries to read, update, move or delete user A data', async () => {
    const alice = await makeUser('alice@example.com');
    const bob = await makeUser('bob@example.com');
    const aliceApp = await createApplication(alice.id, baseInput({ company: 'Alice Secret Co' }));

    await expectAppError(getApplication(bob.id, aliceApp.id), 'NOT_FOUND', 404);
    await expectAppError(
      updateApplication(bob.id, aliceApp.id, { company: 'Hijacked' }),
      'NOT_FOUND',
      404,
    );
    await expectAppError(
      changeApplicationStatus(bob.id, aliceApp.id, { status: 'INTERVIEW' }),
      'NOT_FOUND',
      404,
    );
    await expectAppError(deleteApplication(bob.id, aliceApp.id), 'NOT_FOUND', 404);

    // Nothing changed for Alice.
    const untouched = await getApplication(alice.id, aliceApp.id);
    expect(untouched.company).toBe('Alice Secret Co');
    expect(untouched.status).toBe('APPLIED');
    expect(untouched.transitions).toHaveLength(1);
  });
});
