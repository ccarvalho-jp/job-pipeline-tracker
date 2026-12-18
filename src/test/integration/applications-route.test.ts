import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({
  user: null as null | { id: string; name: string; email: string },
}));

vi.mock('@/lib/auth/session', () => ({
  getSessionUser: async () => session.user,
}));

import { GET as listRoute, POST as createRoute } from '@/app/api/applications/route';
import {
  DELETE as deleteRoute,
  GET as getRoute,
  PATCH as patchRoute,
} from '@/app/api/applications/[id]/route';
import { POST as statusRoute } from '@/app/api/applications/[id]/status/route';

import { resetDatabase, testDb } from './db';

type Ctx = { params: Promise<{ id: string }> };

function ctx(id: string): Ctx {
  return { params: Promise.resolve({ id }) };
}

function jsonRequest(path: string, method: string, body?: unknown, origin = 'http://localhost'): Request {
  return new Request(`http://localhost${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', Origin: origin },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
}

function validPayload(overrides: Record<string, unknown> = {}) {
  return {
    company: 'Northstar Labs',
    role: 'Full-stack Developer',
    portal: 'GREENHOUSE',
    url: 'https://boards.greenhouse.io/northstar/jobs/1',
    stack: 'React, Next.js, TypeScript',
    salary: '',
    appliedAt: '2026-12-10',
    status: 'APPLIED',
    notes: 'Referred by a friend.',
    resumeVersionId: '',
    ...overrides,
  };
}

async function makeUser(email: string, name = 'User') {
  return testDb.user.create({ data: { name, email, passwordHash: 'hash' } });
}

function actAs(user: { id: string; name: string; email: string } | null) {
  session.user = user;
}

beforeEach(async () => {
  await resetDatabase();
  session.user = null;
});

afterAll(async () => {
  await testDb.$disconnect();
});

describe('application routes — authentication and validation', () => {
  it('returns 401 for every endpoint without a session', async () => {
    expect((await listRoute()).status).toBe(401);
    expect((await createRoute(jsonRequest('/api/applications', 'POST', validPayload()))).status).toBe(401);
    expect((await getRoute(jsonRequest('/api/applications/x', 'GET'), ctx('x'))).status).toBe(401);
    expect((await patchRoute(jsonRequest('/api/applications/x', 'PATCH', { company: 'X' }), ctx('x'))).status).toBe(401);
    expect((await deleteRoute(jsonRequest('/api/applications/x', 'DELETE'), ctx('x'))).status).toBe(401);
    expect(
      (await statusRoute(jsonRequest('/api/applications/x/status', 'POST', { status: 'INTERVIEW' }), ctx('x'))).status,
    ).toBe(401);
  });

  it('creates an application and returns 201 with the initial transition', async () => {
    const user = await makeUser('a@example.com');
    actAs(user);

    const response = await createRoute(jsonRequest('/api/applications', 'POST', validPayload()));

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.application).toMatchObject({
      company: 'Northstar Labs',
      role: 'Full-stack Developer',
      portal: 'GREENHOUSE',
      status: 'APPLIED',
      salary: null,
      resumeVersionId: null,
    });
    expect(body.application.transitions).toHaveLength(1);
  });

  it.each([
    ['missing company', validPayload({ company: '' })],
    ['missing role', validPayload({ role: '   ' })],
    ['unknown portal', validPayload({ portal: 'INDEED' })],
    ['unknown status', validPayload({ status: 'GHOSTED' })],
    ['invalid URL', validPayload({ url: 'javascript:alert(1)' })],
    ['invalid applied date', validPayload({ appliedAt: '2026-02-31' })],
    ['future applied date', validPayload({ appliedAt: '2099-01-01' })],
    ['notes too long', validPayload({ notes: 'x'.repeat(5001) })],
  ])('returns 422 for %s', async (_label, payload) => {
    actAs(await makeUser('a@example.com'));
    const response = await createRoute(jsonRequest('/api/applications', 'POST', payload));
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('rejects an empty PATCH body', async () => {
    actAs(await makeUser('a@example.com'));
    const created = await (await createRoute(jsonRequest('/api/applications', 'POST', validPayload()))).json();

    const response = await patchRoute(
      jsonRequest(`/api/applications/${created.application.id}`, 'PATCH', {}),
      ctx(created.application.id),
    );
    expect(response.status).toBe(422);
  });

  it('rejects cross-origin mutations with 403', async () => {
    const user = await makeUser('a@example.com');
    actAs(user);
    const created = await (await createRoute(jsonRequest('/api/applications', 'POST', validPayload()))).json();
    const id = created.application.id;

    const cross = 'http://evil.example';
    expect((await createRoute(jsonRequest('/api/applications', 'POST', validPayload(), cross))).status).toBe(403);
    expect((await patchRoute(jsonRequest(`/api/applications/${id}`, 'PATCH', { company: 'X' }, cross), ctx(id))).status).toBe(403);
    expect((await statusRoute(jsonRequest(`/api/applications/${id}/status`, 'POST', { status: 'OFFER' }, cross), ctx(id))).status).toBe(403);
    expect((await deleteRoute(jsonRequest(`/api/applications/${id}`, 'DELETE', undefined, cross), ctx(id))).status).toBe(403);
  });
});

describe('application routes — CRUD and isolation over HTTP', () => {
  it('lists only the signed-in user applications', async () => {
    const alice = await makeUser('alice@example.com', 'Alice');
    const bob = await makeUser('bob@example.com', 'Bob');

    actAs(alice);
    await createRoute(jsonRequest('/api/applications', 'POST', validPayload({ company: 'Alice Co' })));
    actAs(bob);
    await createRoute(jsonRequest('/api/applications', 'POST', validPayload({ company: 'Bob Co' })));

    const bobList = await (await listRoute()).json();
    expect(bobList.applications.map((app: { company: string }) => app.company)).toEqual(['Bob Co']);

    actAs(alice);
    const aliceList = await (await listRoute()).json();
    expect(aliceList.applications.map((app: { company: string }) => app.company)).toEqual(['Alice Co']);
  });

  it('user B gets 404 on every endpoint for user A application', async () => {
    const alice = await makeUser('alice@example.com', 'Alice');
    const bob = await makeUser('bob@example.com', 'Bob');

    actAs(alice);
    const created = await (await createRoute(jsonRequest('/api/applications', 'POST', validPayload()))).json();
    const id = created.application.id as string;

    actAs(bob);
    expect((await getRoute(jsonRequest(`/api/applications/${id}`, 'GET'), ctx(id))).status).toBe(404);
    expect((await patchRoute(jsonRequest(`/api/applications/${id}`, 'PATCH', { company: 'Hijacked' }), ctx(id))).status).toBe(404);
    expect((await statusRoute(jsonRequest(`/api/applications/${id}/status`, 'POST', { status: 'OFFER' }), ctx(id))).status).toBe(404);
    expect((await deleteRoute(jsonRequest(`/api/applications/${id}`, 'DELETE'), ctx(id))).status).toBe(404);

    actAs(alice);
    const stillThere = await (await getRoute(jsonRequest(`/api/applications/${id}`, 'GET'), ctx(id))).json();
    expect(stillThere.application.company).toBe('Northstar Labs');
    expect(stillThere.application.status).toBe('APPLIED');
  });

  it('updates and deletes an application through the API', async () => {
    actAs(await makeUser('a@example.com'));
    const created = await (await createRoute(jsonRequest('/api/applications', 'POST', validPayload()))).json();
    const id = created.application.id as string;

    const patched = await patchRoute(
      jsonRequest(`/api/applications/${id}`, 'PATCH', { company: 'Aurora Health', salary: 'R$ 10.000' }),
      ctx(id),
    );
    expect(patched.status).toBe(200);
    expect((await patched.json()).application).toMatchObject({
      company: 'Aurora Health',
      salary: 'R$ 10.000',
    });

    const removed = await deleteRoute(jsonRequest(`/api/applications/${id}`, 'DELETE'), ctx(id));
    expect(removed.status).toBe(204);
    expect((await getRoute(jsonRequest(`/api/applications/${id}`, 'GET'), ctx(id))).status).toBe(404);
  });

  it('moves status with history and enforces reopen rules over HTTP', async () => {
    actAs(await makeUser('a@example.com'));
    const created = await (
      await createRoute(jsonRequest('/api/applications', 'POST', validPayload({ status: 'OFFER' })))
    ).json();
    const id = created.application.id as string;

    const same = await statusRoute(jsonRequest(`/api/applications/${id}/status`, 'POST', { status: 'OFFER' }), ctx(id));
    expect(same.status).toBe(422);
    expect((await same.json()).error.code).toBe('SAME_STATUS');

    const blocked = await statusRoute(
      jsonRequest(`/api/applications/${id}/status`, 'POST', { status: 'SCREENING' }),
      ctx(id),
    );
    expect(blocked.status).toBe(409);
    expect((await blocked.json()).error.code).toBe('REOPEN_REQUIRED');

    const reopened = await statusRoute(
      jsonRequest(`/api/applications/${id}/status`, 'POST', { status: 'SCREENING', reopen: true }),
      ctx(id),
    );
    expect(reopened.status).toBe(200);
    const body = await reopened.json();
    expect(body.application.status).toBe('SCREENING');
    expect(body.application.transitions.map((t: { toStatus: string }) => t.toStatus)).toEqual([
      'OFFER',
      'SCREENING',
    ]);
  });
});
