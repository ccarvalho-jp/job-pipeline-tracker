import { beforeEach, describe, expect, it, vi } from 'vitest';

const session = vi.hoisted(() => ({
  user: null as null | { id: string; name: string; email: string },
}));

const importJobFromUrl = vi.hoisted(() => vi.fn());

vi.mock('@/lib/auth/session', () => ({
  getSessionUser: async () => session.user,
}));

vi.mock('@/server/import/service', () => ({
  importJobFromUrl,
}));

import { POST as importRoute } from '@/app/api/import/url/route';

function request(body: unknown, origin = 'http://localhost'): Request {
  return new Request('http://localhost/api/import/url', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  session.user = { id: 'user-1', name: 'Alex', email: 'alex@example.com' };
  importJobFromUrl.mockReset();
});

describe('POST /api/import/url', () => {
  it('returns 401 without a session', async () => {
    session.user = null;
    const response = await importRoute(request({ url: 'https://example.com/job' }));
    expect(response.status).toBe(401);
    expect(importJobFromUrl).not.toHaveBeenCalled();
  });

  it.each([
    ['empty', { url: '' }],
    ['not a URL', { url: 'hello' }],
    ['javascript URL', { url: 'javascript:alert(1)' }],
    ['ftp URL', { url: 'ftp://example.com/job' }],
    ['missing field', {}],
  ])('returns 422 for %s', async (_label, body) => {
    const response = await importRoute(request(body));
    expect(response.status).toBe(422);
    expect(importJobFromUrl).not.toHaveBeenCalled();
  });

  it('rejects cross-origin calls', async () => {
    const response = await importRoute(request({ url: 'https://example.com/job' }, 'http://evil.example'));
    expect(response.status).toBe(403);
  });

  it('passes the trimmed URL to the importer and returns its result', async () => {
    importJobFromUrl.mockResolvedValue({
      ok: true,
      role: 'Backend Engineer',
      company: 'Acme',
      portal: 'LINKEDIN',
      pageTitle: 'Backend Engineer - Acme | LinkedIn',
      sourceUrl: 'https://www.linkedin.com/jobs/view/1',
    });

    const response = await importRoute(request({ url: '  https://www.linkedin.com/jobs/view/1  ' }));

    expect(response.status).toBe(200);
    expect(importJobFromUrl).toHaveBeenCalledWith('https://www.linkedin.com/jobs/view/1');
    expect(await response.json()).toMatchObject({ ok: true, company: 'Acme', role: 'Backend Engineer' });
  });

  it('returns 200 with ok:false so the client can fall back to manual entry', async () => {
    importJobFromUrl.mockResolvedValue({ ok: false, code: 'TIMEOUT', message: 'The page took too long to respond.' });

    const response = await importRoute(request({ url: 'https://slow.example.com/job' }));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      ok: false,
      code: 'TIMEOUT',
      message: 'The page took too long to respond.',
    });
  });
});