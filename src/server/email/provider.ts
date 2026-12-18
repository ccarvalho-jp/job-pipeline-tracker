import 'server-only';

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export type EmailSender = (message: EmailMessage) => Promise<{ id: string }>;

const RESEND_ENDPOINT = 'https://api.resend.com/emails';

type Env = Record<string, string | undefined>;

export function isEmailConfigured(env: Env = process.env): boolean {
  return Boolean(env.RESEND_API_KEY?.trim() && env.ALERT_EMAIL_FROM?.trim());
}

export function appBaseUrl(env: Env = process.env): string {
  const raw = env.APP_URL?.trim() || env.AUTH_URL?.trim() || 'http://localhost:3000';
  return raw.replace(/\/+$/, '');
}

/**
 * Minimal Resend client over fetch (free tier, no credit card, no SDK
 * dependency). Swap this function for any other provider with the same
 * EmailSender signature.
 */
export function createResendSender(
  options: { apiKey?: string; from?: string; fetchImpl?: typeof fetch } = {},
): EmailSender {
  const apiKey = options.apiKey ?? process.env.RESEND_API_KEY?.trim();
  const from = options.from ?? process.env.ALERT_EMAIL_FROM?.trim();
  const fetchImpl = options.fetchImpl ?? fetch;

  if (!apiKey || !from) {
    throw new Error('Resend is not configured (RESEND_API_KEY / ALERT_EMAIL_FROM).');
  }

  return async (message) => {
    const response = await fetchImpl(RESEND_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [message.to],
        subject: message.subject,
        text: message.text,
        html: message.html,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (!response.ok) {
      const detail = (await response.text().catch(() => '')).slice(0, 200);
      throw new Error(`Resend responded with ${response.status}${detail ? `: ${detail}` : ''}`);
    }

    const body = (await response.json().catch(() => ({}))) as { id?: string };
    return { id: body.id ?? '' };
  };
}
