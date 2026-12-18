export const ALERT_TYPES = ['STALE', 'FOLLOW_UP'] as const;

export type AlertType = (typeof ALERT_TYPES)[number];

export const ALERT_TYPE_LABELS: Record<AlertType, string> = {
  STALE: 'Stale',
  FOLLOW_UP: 'Follow-up due',
};

/** Shared by the alerts service and the demo seed so wording never drifts. */
export function staleAlertMessage(input: { company: string; role: string; days: number }): string {
  return `${input.company} · ${input.role} — no movement for ${input.days} days.`;
}

export function followUpAlertMessage(input: { company: string; role: string }): string {
  return `Follow up with ${input.company} about ${input.role}.`;
}
