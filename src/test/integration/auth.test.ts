import { compare } from 'bcryptjs';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { POST as registerRoute } from '@/app/api/auth/register/route';
import { registerUser, verifyCredentials } from '@/server/services/auth';

import { resetDatabase, testDb } from './db';

beforeEach(async () => {
  await resetDatabase();
});

afterAll(async () => {
  await testDb.$disconnect();
});

function registerRequest(body: unknown): Request {
  return new Request('http://localhost/api/auth/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('auth service', () => {
  it('stores a bcrypt hash instead of the raw password', async () => {
    const result = await registerUser({
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      password: 'correct horse battery',
    });

    expect(result.ok).toBe(true);
    const row = await testDb.user.findUniqueOrThrow({ where: { email: 'ada@example.com' } });
    expect(row.passwordHash).not.toContain('correct horse battery');
    expect(await compare('correct horse battery', row.passwordHash)).toBe(true);
  });

  it('returns EMAIL_IN_USE for a duplicate email', async () => {
    const input = { name: 'Ada', email: 'ada@example.com', password: 'password-123' };
    expect((await registerUser(input)).ok).toBe(true);
    expect(await registerUser(input)).toEqual({ ok: false, reason: 'EMAIL_IN_USE' });
  });

  it('verifies the right password and rejects the wrong one', async () => {
    await registerUser({ name: 'Ada', email: 'ada@example.com', password: 'password-123' });

    const ok = await verifyCredentials('ada@example.com', 'password-123');
    expect(ok).toMatchObject({ email: 'ada@example.com', name: 'Ada' });

    expect(await verifyCredentials('ada@example.com', 'wrong-password')).toBeNull();
    expect(await verifyCredentials('nobody@example.com', 'password-123')).toBeNull();
  });
});

describe('POST /api/auth/register', () => {
  it('creates an account and never returns the password hash', async () => {
    const response = await registerRoute(
      registerRequest({ name: 'Ada', email: '  Ada@Example.com ', password: 'password-123' }),
    );

    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.user).toMatchObject({ name: 'Ada', email: 'ada@example.com' });
    expect(JSON.stringify(body)).not.toContain('passwordHash');

    const stored = await testDb.user.findUniqueOrThrow({ where: { email: 'ada@example.com' } });
    expect(stored.email).toBe('ada@example.com');
  });

  it('returns 409 when the email is already registered', async () => {
    const payload = { name: 'Ada', email: 'ada@example.com', password: 'password-123' };
    await registerRoute(registerRequest(payload));
    const second = await registerRoute(registerRequest({ ...payload, email: 'ADA@example.com' }));

    expect(second.status).toBe(409);
    expect(await second.json()).toMatchObject({ error: { code: 'EMAIL_IN_USE' } });
  });

  it.each([
    { label: 'short name', payload: { name: 'A', email: 'ada@example.com', password: 'password-123' } },
    { label: 'invalid email', payload: { name: 'Ada', email: 'not-an-email', password: 'password-123' } },
    { label: 'short password', payload: { name: 'Ada', email: 'ada@example.com', password: 'short' } },
    { label: 'long password', payload: { name: 'Ada', email: 'ada@example.com', password: 'x'.repeat(73) } },
    { label: 'missing password', payload: { name: 'Ada', email: 'ada@example.com' } },
  ])('returns 422 for invalid input ($label)', async ({ payload }) => {
    const response = await registerRoute(registerRequest(payload));
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({ error: { code: 'VALIDATION_ERROR' } });
  });

  it('returns 422 for malformed JSON', async () => {
    const request = new Request('http://localhost/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not json',
    });
    const response = await registerRoute(request);
    expect(response.status).toBe(422);
  });
});
