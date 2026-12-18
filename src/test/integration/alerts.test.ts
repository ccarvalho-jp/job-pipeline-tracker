import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({
  user: null as null | { id: string; name: string; email: string },
}));

vi.mock('@/lib/auth/session', () => ({
  getSessionUser: async () => session.user,
}));

import { POST as refreshAlertsRoute } from '@/app/api/alerts/refresh/route';
import { GET as cronAlertsRoute } from '@/app/api/cron/alerts/route';
import { POST as createFollowUpRoute } from '@/app/api/applications/[id]/follow-ups/route';
import { DELETE as deleteFollowUpRoute, PATCH as patchFollowUpRoute } from '@/app/api/follow-ups/[id]/route';
import { GET as metricsRoute } from '@/app/api/metrics/route';
import { addDays, formatDateOnly } from '@/lib/domain/dates';
import type { ApplicationCreateInput } from '@/lib/validation/applications';
import {
  generateAlertsForUser,
  listActiveAlerts,
  runDailyAlerts,
} from '@/server/services/alerts';
import {
  createApplication,
  updateApplication,
  changeApplicationStatus,
} from '@/server/services/applications';
import type { EmailMessage, EmailSender } from '@/server/email/provider';
import {
  createFollowUp,
  deleteFollowUp,
  listUpcomingFollowUps,
  setFollowUpDone,
} from '@/server/services/followups';
import { getDashboardData, getMetrics } from '@/server/services/metrics';

import { resetDatabase, testDb } from './db';

function daysAgo(days: number): string {
  return formatDateOnly(addDays(new Date(), -days));
}

function appInput(overrides: Partial<ApplicationCreateInput> = {}): ApplicationCreateInput {
  return {
    company: 'Kestrel Cloud',
    role: 'Backend Engineer',
    portal: 'LINKEDIN',
    url: null,
    stack: null,
    salary: null,
    appliedAt: daysAgo(20),
    status: 'APPLIED',
    notes: null,
    resumeVersionId: null,
    ...overrides,
  };
}

async function makeUser(email: string, name = 'User') {
  return testDb.user.create({ data: { name, email, passwordHash: 'hash' } });
}

function recordingSender(): { sender: EmailSender; messages: EmailMessage[] } {
  const messages: EmailMessage[] = [];
  return {
    messages,
    sender: async (message) => {
      messages.push(message);
      return { id: 'email_test' };
    },
  };
}

const failingSender: EmailSender = async () => {
  throw new Error('Resend responded with 500: boom');
};

type Ctx = { params: Promise<{ id: string }> };
const ctx = (id: string): Ctx => ({ params: Promise.resolve({ id }) });

beforeEach(async () => {
  await resetDatabase();
  session.user = null;
});

afterAll(async () => {
  await testDb.$disconnect();
});

describe('stale alerts', () => {
  it('creates a STALE alert for an active application with no movement for 14+ days', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, appInput({ appliedAt: daysAgo(20) }));

    const summary = await generateAlertsForUser(user.id);

    expect(summary).toEqual({ generated: 1, resolved: 0 });
    const alerts = await listActiveAlerts(user.id);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      type: 'STALE',
      applicationId: created.id,
      company: 'Kestrel Cloud',
      role: 'Backend Engineer',
      emailedAt: null,
    });
    expect(alerts[0]?.message).toContain('no movement for 20 days');
  });

  it('ignores fresh applications and closed ones', async () => {
    const user = await makeUser('a@example.com');
    await createApplication(user.id, appInput({ appliedAt: daysAgo(5) }));
    await createApplication(
      user.id,
      appInput({ appliedAt: daysAgo(60), status: 'OFFER', company: 'Aurora Health' }),
    );
    await createApplication(
      user.id,
      appInput({ appliedAt: daysAgo(60), status: 'REJECTED', company: 'Gupy Co' }),
    );

    const summary = await generateAlertsForUser(user.id);
    expect(summary.generated).toBe(0);
    expect(await listActiveAlerts(user.id)).toEqual([]);
  });

  it('is idempotent across runs', async () => {
    const user = await makeUser('a@example.com');
    await createApplication(user.id, appInput());

    expect((await generateAlertsForUser(user.id)).generated).toBe(1);
    expect(await generateAlertsForUser(user.id)).toEqual({ generated: 0, resolved: 0 });
    expect(await testDb.alert.count()).toBe(1);
  });

  it('resolves the alert when the application moves', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, appInput());
    await generateAlertsForUser(user.id);
    const { sender } = recordingSender();
    await runDailyAlerts({ userId: user.id, sender });
    const before = await testDb.alert.findFirstOrThrow();
    expect(before.emailedAt).not.toBeNull();

    await changeApplicationStatus(user.id, created.id, { status: 'SCREENING' });

    expect(await listActiveAlerts(user.id)).toEqual([]);
    const after = await testDb.alert.findUniqueOrThrow({ where: { id: before.id } });
    expect(after.resolvedAt).not.toBeNull();
  });

  it('reopens an alert that was resolved by a previous run when the app becomes stale again', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, appInput());
    await generateAlertsForUser(user.id);
    const { sender } = recordingSender();
    await runDailyAlerts({ userId: user.id, sender });

    // Move the applied date to "recent": next run resolves the stale alert.
    await updateApplication(user.id, created.id, { appliedAt: daysAgo(2) });
    expect(await generateAlertsForUser(user.id)).toEqual({ generated: 0, resolved: 1 });
    expect(await listActiveAlerts(user.id)).toEqual([]);

    // Back to an old date: the alert reopens and is eligible for email again.
    await updateApplication(user.id, created.id, { appliedAt: daysAgo(25) });
    expect(await generateAlertsForUser(user.id)).toEqual({ generated: 1, resolved: 0 });

    const alerts = await listActiveAlerts(user.id);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.emailedAt).toBeNull();
    expect(alerts[0]?.message).toContain('no movement for 25 days');
  });
});

describe('follow-up reminders and alerts', () => {
  it('only alerts when a reminder is due and not done', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, appInput({ appliedAt: daysAgo(3) }));

    const future = await createFollowUp(user.id, created.id, {
      dueAt: new Date(Date.now() + 86_400_000).toISOString(),
      note: 'Ping recruiter',
    });
    expect(await generateAlertsForUser(user.id)).toEqual({ generated: 0, resolved: 0 });
    expect(await listUpcomingFollowUps(user.id)).toHaveLength(1);

    await createFollowUp(user.id, created.id, {
      dueAt: new Date(Date.now() - 60_000).toISOString(),
      note: 'Overdue one',
    });
    expect(await generateAlertsForUser(user.id)).toEqual({ generated: 1, resolved: 0 });

    const alerts = await listActiveAlerts(user.id);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      type: 'FOLLOW_UP',
      applicationId: created.id,
      message: 'Follow up with Kestrel Cloud about Backend Engineer.',
    });
    expect(alerts[0]?.followUpDueAt).toEqual(expect.any(String));
    expect(future.doneAt).toBeNull();

    // The still-future reminder is listed as upcoming.
    expect((await listUpcomingFollowUps(user.id)).map((f) => f.note)).toEqual(['Ping recruiter']);
  });

  it('completing a reminder resolves its alert; reopening re-arms it', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, appInput({ appliedAt: daysAgo(3) }));
    const reminder = await createFollowUp(user.id, created.id, {
      dueAt: new Date(Date.now() - 60_000).toISOString(),
      note: null,
    });
    await generateAlertsForUser(user.id);
    const { sender } = recordingSender();
    await runDailyAlerts({ userId: user.id, sender });

    const done = await setFollowUpDone(user.id, reminder.id, true);
    expect(done.doneAt).not.toBeNull();
    expect(await listActiveAlerts(user.id)).toEqual([]);

    const undone = await setFollowUpDone(user.id, reminder.id, false);
    expect(undone.doneAt).toBeNull();
    expect(await generateAlertsForUser(user.id)).toEqual({ generated: 1, resolved: 0 });

    const alerts = await listActiveAlerts(user.id);
    expect(alerts).toHaveLength(1);
    expect(alerts[0]?.emailedAt).toBeNull();
  });

  it('deleting a reminder removes its alert', async () => {
    const user = await makeUser('a@example.com');
    const created = await createApplication(user.id, appInput({ appliedAt: daysAgo(3) }));
    const reminder = await createFollowUp(user.id, created.id, {
      dueAt: new Date(Date.now() - 60_000).toISOString(),
      note: null,
    });
    await generateAlertsForUser(user.id);
    expect(await testDb.alert.count()).toBe(1);

    await deleteFollowUp(user.id, reminder.id);
    expect(await testDb.alert.count()).toBe(0);
  });

  it('isolates reminders and alerts per user', async () => {
    const alice = await makeUser('alice@example.com');
    const bob = await makeUser('bob@example.com');
    const aliceApp = await createApplication(alice.id, appInput({ appliedAt: daysAgo(3) }));
    const aliceReminder = await createFollowUp(alice.id, aliceApp.id, {
      dueAt: new Date(Date.now() - 60_000).toISOString(),
      note: 'Alice follow-up',
    });

    await expect(
      createFollowUp(bob.id, aliceApp.id, { dueAt: new Date().toISOString(), note: null }),
    ).rejects.toMatchObject({ status: 404 });
    await expect(setFollowUpDone(bob.id, aliceReminder.id, true)).rejects.toMatchObject({ status: 404 });
    await expect(deleteFollowUp(bob.id, aliceReminder.id)).rejects.toMatchObject({ status: 404 });

    await generateAlertsForUser(alice.id);
    expect(await listActiveAlerts(alice.id)).toHaveLength(1);
    expect(await listActiveAlerts(bob.id)).toEqual([]);
    expect(await listUpcomingFollowUps(bob.id)).toEqual([]);
  });
});

describe('email delivery and the daily job', () => {
  it('does nothing when no email provider is configured', async () => {
    const user = await makeUser('a@example.com');
    await createApplication(user.id, appInput());
    await generateAlertsForUser(user.id);

    const summary = await runDailyAlerts({ sender: null });
    expect(summary.email).toEqual({ configured: false, sent: 0, failed: 0 });
    expect((await testDb.alert.findFirstOrThrow()).emailedAt).toBeNull();
  });

  it('sends one digest per user, marks alerts as emailed and does not resend', async () => {
    const alice = await makeUser('alice@example.com', 'Alice');
    const bob = await makeUser('bob@example.com', 'Bob');
    await createApplication(alice.id, appInput({ company: 'Alice Co' }));
    await createApplication(bob.id, appInput({ company: 'Bob Co' }));
    await createApplication(bob.id, appInput({ company: 'Bob Two' }));
    await generateAlertsForUser(alice.id);
    await generateAlertsForUser(bob.id);

    const { sender, messages } = recordingSender();
    const summary = await runDailyAlerts({ sender });

    expect(summary.users).toBe(2);
    expect(summary.email).toEqual({ configured: true, sent: 2, failed: 0 });
    expect(messages).toHaveLength(2);
    expect(messages.find((m) => m.to === 'alice@example.com')?.text).toContain('Alice Co');
    expect(messages.find((m) => m.to === 'bob@example.com')?.text).toContain('Bob Co');
    expect(messages.find((m) => m.to === 'bob@example.com')?.text).toContain('Bob Two');

    const emailed = await testDb.alert.findMany({ where: { emailedAt: { not: null } } });
    expect(emailed).toHaveLength(3);

    // Nothing new → nothing sent.
    const second = await runDailyAlerts({ sender });
    expect(second.email).toEqual({ configured: true, sent: 0, failed: 0 });
    expect(messages).toHaveLength(2);
  });

  it('records email errors without losing the alert and retries next run', async () => {
    const user = await makeUser('a@example.com');
    await createApplication(user.id, appInput());
    await generateAlertsForUser(user.id);

    const failed = await runDailyAlerts({ userId: user.id, sender: failingSender });
    expect(failed.email).toEqual({ configured: true, sent: 0, failed: 1 });
    const alert = await testDb.alert.findFirstOrThrow();
    expect(alert.emailedAt).toBeNull();
    expect(alert.emailError).toContain('Resend responded with 500');

    const { sender } = recordingSender();
    const retried = await runDailyAlerts({ userId: user.id, sender });
    expect(retried.email).toEqual({ configured: true, sent: 1, failed: 0 });
    const after = await testDb.alert.findFirstOrThrow();
    expect(after.emailedAt).not.toBeNull();
    expect(after.emailError).toBeNull();
  });
});

describe('alert routes', () => {
  it('POST /api/alerts/refresh requires a session and only touches the signed-in user', async () => {
    const alice = await makeUser('alice@example.com');
    const bob = await makeUser('bob@example.com');
    await createApplication(alice.id, appInput({ company: 'Alice Co' }));
    await createApplication(bob.id, appInput({ company: 'Bob Co' }));

    const anonymous = await refreshAlertsRoute(
      new Request('http://localhost/api/alerts/refresh', { method: 'POST' }),
    );
    expect(anonymous.status).toBe(401);

    session.user = bob;
    const response = await refreshAlertsRoute(
      new Request('http://localhost/api/alerts/refresh', {
        method: 'POST',
        headers: { Origin: 'http://localhost' },
      }),
    );
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.run).toMatchObject({ users: 1, generated: 1 });
    expect(body.alerts).toHaveLength(1);
    expect(body.alerts[0].company).toBe('Bob Co');

    // Alice was not part of Bob's refresh.
    expect(await testDb.alert.count({ where: { userId: alice.id } })).toBe(0);
  });

  it('GET /api/cron/alerts enforces CRON_SECRET', async () => {
    const user = await makeUser('a@example.com');
    await createApplication(user.id, appInput());

    vi.stubEnv('CRON_SECRET', '');
    const disabled = await cronAlertsRoute(new Request('http://localhost/api/cron/alerts'));
    expect(disabled.status).toBe(503);

    vi.stubEnv('CRON_SECRET', 'cron-test-secret');
    const missing = await cronAlertsRoute(new Request('http://localhost/api/cron/alerts'));
    expect(missing.status).toBe(401);

    const wrong = await cronAlertsRoute(
      new Request('http://localhost/api/cron/alerts', {
        headers: { Authorization: 'Bearer nope' },
      }),
    );
    expect(wrong.status).toBe(401);

    const ok = await cronAlertsRoute(
      new Request('http://localhost/api/cron/alerts', {
        headers: { Authorization: 'Bearer cron-test-secret' },
      }),
    );
    expect(ok.status).toBe(200);
    const body = await ok.json();
    expect(body).toMatchObject({
      ok: true,
      users: 1,
      generated: 1,
      email: { configured: false, sent: 0, failed: 0 },
    });
    vi.unstubAllEnvs();
  });

  it('follow-up routes enforce session, ownership and validation', async () => {
    const alice = await makeUser('alice@example.com');
    const bob = await makeUser('bob@example.com');
    const aliceApp = await createApplication(alice.id, appInput({ appliedAt: daysAgo(3) }));

    const body = JSON.stringify({ dueAt: new Date(Date.now() + 3600_000).toISOString(), note: 'Ping' });
    const post = (applicationId: string, origin = 'http://localhost') =>
      new Request(`http://localhost/api/applications/${applicationId}/follow-ups`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Origin: origin },
        body,
      });

    expect((await createFollowUpRoute(post(aliceApp.id), ctx(aliceApp.id))).status).toBe(401);

    session.user = bob;
    expect((await createFollowUpRoute(post(aliceApp.id), ctx(aliceApp.id))).status).toBe(404);

    session.user = alice;
    expect((await createFollowUpRoute(post(aliceApp.id, 'http://evil.example'), ctx(aliceApp.id))).status).toBe(403);

    const created = await createFollowUpRoute(post(aliceApp.id), ctx(aliceApp.id));
    expect(created.status).toBe(201);
    const followUp = (await created.json()).followUp;
    expect(followUp.doneAt).toBeNull();

    const badBody = new Request(`http://localhost/api/follow-ups/${followUp.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' },
      body: JSON.stringify({ dueAt: '2027-01-01T00:00:00.000Z' }),
    });
    expect((await patchFollowUpRoute(badBody, ctx(followUp.id))).status).toBe(422);

    const done = await patchFollowUpRoute(
      new Request(`http://localhost/api/follow-ups/${followUp.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Origin: 'http://localhost' },
        body: JSON.stringify({ done: true }),
      }),
      ctx(followUp.id),
    );
    expect(done.status).toBe(200);
    expect((await done.json()).followUp.doneAt).not.toBeNull();

    const removed = await deleteFollowUpRoute(
      new Request(`http://localhost/api/follow-ups/${followUp.id}`, {
        method: 'DELETE',
        headers: { Origin: 'http://localhost' },
      }),
      ctx(followUp.id),
    );
    expect(removed.status).toBe(204);
    expect(await testDb.followUp.count()).toBe(0);
  });

  it('GET /api/metrics is scoped to the signed-in user', async () => {
    const alice = await makeUser('alice@example.com');
    const bob = await makeUser('bob@example.com');
    await createApplication(alice.id, appInput({ company: 'Alice Co', appliedAt: daysAgo(3), status: 'SCREENING' }));
    await createApplication(bob.id, appInput({ company: 'Bob Co', appliedAt: daysAgo(3), status: 'REJECTED' }));

    session.user = bob;
    const response = await metricsRoute();
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.metrics.total).toBe(1);
    expect(body.metrics.byStatus.REJECTED).toBe(1);
    expect(body.metrics.byStatus.SCREENING).toBe(0);
    expect(body.alerts).toEqual([]);
    expect(body.emailConfigured).toBe(false);
  });

  it('dashboard data mixes metrics, alerts and upcoming reminders for one user', async () => {
    const user = await makeUser('a@example.com');
    await createApplication(user.id, appInput({ appliedAt: daysAgo(20) }));
    const fresh = await createApplication(user.id, appInput({ appliedAt: daysAgo(2), company: 'Northstar Labs' }));
    await createFollowUp(user.id, fresh.id, {
      dueAt: new Date(Date.now() + 86_400_000).toISOString(),
      note: 'Check back',
    });
    await generateAlertsForUser(user.id);

    const data = await getDashboardData(user.id);
    expect(data.metrics.total).toBe(2);
    expect(data.alerts).toHaveLength(1);
    expect(data.upcomingFollowUps).toHaveLength(1);
    expect(data.activeCount).toBe(2);
    expect(data.staleCount).toBe(1);
    expect(data.emailConfigured).toBe(false);

    const metrics = await getMetrics(user.id);
    expect(metrics).toEqual(data.metrics);
  });
});
