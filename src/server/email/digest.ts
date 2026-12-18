import { ALERT_TYPE_LABELS, type AlertType } from '@/lib/domain/alerts';

export type DigestAlert = {
  type: AlertType;
  message: string;
};

export type AlertDigest = {
  subject: string;
  text: string;
  html: string;
};

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

/** Plain-text + HTML digest email for the alerts job. Pure and easy to test. */
export function buildAlertDigest(input: {
  userName: string;
  alerts: readonly DigestAlert[];
  dashboardUrl: string;
}): AlertDigest {
  const count = input.alerts.length;
  const subject = `Job Pipeline Tracker — ${count} ${count === 1 ? 'item needs' : 'items need'} attention`;

  const textLines = [
    `Hi ${input.userName},`,
    '',
    'Here is what needs attention in your job pipeline:',
    '',
    ...input.alerts.map((alert) => `- [${ALERT_TYPE_LABELS[alert.type]}] ${alert.message}`),
    '',
    `Open your dashboard: ${input.dashboardUrl}`,
    '',
    'You are receiving this because you enabled email alerts in Job Pipeline Tracker.',
  ];

  const htmlItems = input.alerts
    .map(
      (alert) =>
        `<li style="margin: 0 0 8px;"><strong>${escapeHtml(ALERT_TYPE_LABELS[alert.type])}:</strong> ${escapeHtml(alert.message)}</li>`,
    )
    .join('');

  const html = [
    `<p>Hi ${escapeHtml(input.userName)},</p>`,
    '<p>Here is what needs attention in your job pipeline:</p>',
    `<ul style="padding-left: 18px;">${htmlItems}</ul>`,
    `<p><a href="${escapeHtml(input.dashboardUrl)}">Open your dashboard</a></p>`,
    '<p style="color: #6b6b6b; font-size: 13px;">You are receiving this because you enabled email alerts in Job Pipeline Tracker.</p>',
  ].join('\n');

  return { subject, text: textLines.join('\n'), html };
}
