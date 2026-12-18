import { describe, expect, it, vi } from 'vitest';

import { buildAlertDigest } from '@/server/email/digest';
import { appBaseUrl, createResendSender, isEmailConfigured } from '@/server/email/provider';

describe('buildAlertDigest', () => {
  it('summarises alerts with a clear subject for a single item', () => {
    const digest = buildAlertDigest({
      userName: 'Alex',
      alerts: [{ type: 'STALE', message: 'Kestrel Cloud · Backend Engineer — no movement for 21 days.' }],
      dashboardUrl: 'https://app.example.com/app',
    });

    expect(digest.subject).toBe('Job Pipeline Tracker — 1 item needs attention');
    expect(digest.text).toContain('Hi Alex,');
    expect(digest.text).toContain(
      '- [Stale] Kestrel Cloud · Backend Engineer — no movement for 21 days.',
    );
    expect(digest.text).toContain('https://app.example.com/app');
    expect(digest.html).toContain('<strong>Stale:</strong>');
    expect(digest.html).toContain('href="https://app.example.com/app"');
  });

  it('uses the plural form and lists every alert', () => {
    const digest = buildAlertDigest({
      userName: 'Alex',
      alerts: [
        { type: 'FOLLOW_UP', message: 'Follow up with Aurora Health about Data Engineer.' },
        { type: 'STALE', message: 'Kestrel Cloud · Backend Engineer — no movement for 14 days.' },
      ],
      dashboardUrl: 'http://localhost:3000/app',
    });

    expect(digest.subject).toBe('Job Pipeline Tracker — 2 items need attention');
    expect(digest.text).toContain('[Follow-up due] Follow up with Aurora Health');
    expect(digest.text).toContain('[Stale] Kestrel Cloud');
    expect(digest.html.match(/<li /g)).toHaveLength(2);
  });

  it('escapes HTML from alert messages and user names', () => {
    const digest = buildAlertDigest({
      userName: '<b>Alex</b>',
      alerts: [{ type: 'STALE', message: 'Acme <script>alert(1)</script> & Co' }],
      dashboardUrl: 'https://app.example.com/app',
    });

    expect(digest.html).not.toContain('<script>');
    expect(digest.html).not.toContain('<b>Alex</b>');
    expect(digest.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; Co');
    expect(digest.html).toContain('&lt;b&gt;Alex&lt;/b&gt;');
  });
});

describe('email provider config', () => {
  it('is configured only when key and sender are both present', () => {
    expect(isEmailConfigured({})).toBe(false);
    expect(isEmailConfigured({ RESEND_API_KEY: 're_123' })).toBe(false);
    expect(isEmailConfigured({ ALERT_EMAIL_FROM: 'a@b.c' })).toBe(false);
    expect(
      isEmailConfigured({ RESEND_API_KEY: 're_123', ALERT_EMAIL_FROM: 'a@b.c' }),
    ).toBe(true);
    expect(
      isEmailConfigured({ RESEND_API_KEY: '  ', ALERT_EMAIL_FROM: 'a@b.c' }),
    ).toBe(false);
  });

  it('derives the app base URL without trailing slash', () => {
    expect(appBaseUrl({ AUTH_URL: 'https://demo.example.com/' })).toBe(
      'https://demo.example.com',
    );
    expect(
      appBaseUrl({ APP_URL: 'https://app.example.com', AUTH_URL: 'http://localhost:3000' }),
    ).toBe('https://app.example.com');
    expect(appBaseUrl({})).toBe('http://localhost:3000');
  });

  it('sends email through the Resend HTTP API', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: 'email_123' }), { status: 200 }));
    const sender = createResendSender({
      apiKey: 're_test_key',
      from: 'Tracker <alerts@example.com>',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    const result = await sender({
      to: 'alex@example.com',
      subject: 'Hello',
      text: 'plain',
      html: '<p>html</p>',
    });

    expect(result).toEqual({ id: 'email_123' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('https://api.resend.com/emails');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_test_key');
    expect(JSON.parse(String(init.body))).toEqual({
      from: 'Tracker <alerts@example.com>',
      to: ['alex@example.com'],
      subject: 'Hello',
      text: 'plain',
      html: '<p>html</p>',
    });
  });

  it('throws a readable error when Resend rejects the request', async () => {
    const fetchMock = vi.fn(async () => new Response('domain not verified', { status: 403 }));
    const sender = createResendSender({
      apiKey: 're_test_key',
      from: 'alerts@example.com',
      fetchImpl: fetchMock as unknown as typeof fetch,
    });

    await expect(
      sender({ to: 'alex@example.com', subject: 's', text: 't', html: 'h' }),
    ).rejects.toThrow('Resend responded with 403: domain not verified');
  });

  it('refuses to build a sender without credentials', () => {
    expect(() => createResendSender({ apiKey: '', from: '' })).toThrow('Resend is not configured');
  });
});