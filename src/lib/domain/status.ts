/**
 * Funnel rules for job applications. Pure functions — shared by the API,
 * the Kanban board and the tests.
 *
 * Active stages (Applied, Screening, Interview) can move freely between each
 * other, since correcting a card is normal. Offer and Rejected are terminal:
 * leaving them for an active stage requires an explicit reopen flag.
 */

export const APPLICATION_STATUSES = ['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'REJECTED'] as const;

export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

export const ACTIVE_STATUSES = ['APPLIED', 'SCREENING', 'INTERVIEW'] as const satisfies readonly ApplicationStatus[];

export const TERMINAL_STATUSES = ['OFFER', 'REJECTED'] as const satisfies readonly ApplicationStatus[];

/** Reaching any of these at any point counts as a response from the company. */
export const RESPONSE_STATUSES = ['SCREENING', 'INTERVIEW', 'OFFER'] as const satisfies readonly ApplicationStatus[];

export const STATUS_LABELS: Record<ApplicationStatus, string> = {
  APPLIED: 'Applied',
  SCREENING: 'Screening',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  REJECTED: 'Rejected',
};

export function isActiveStatus(status: ApplicationStatus): boolean {
  return (ACTIVE_STATUSES as readonly ApplicationStatus[]).includes(status);
}

export function isTerminalStatus(status: ApplicationStatus): boolean {
  return (TERMINAL_STATUSES as readonly ApplicationStatus[]).includes(status);
}

export function isResponseStatus(status: ApplicationStatus): boolean {
  return (RESPONSE_STATUSES as readonly ApplicationStatus[]).includes(status);
}

export type TransitionDecision =
  | { ok: true; reopened: boolean }
  | { ok: false; code: 'SAME_STATUS' | 'REOPEN_REQUIRED'; message: string };

export function evaluateTransition(
  from: ApplicationStatus,
  to: ApplicationStatus,
  options: { reopen?: boolean } = {},
): TransitionDecision {
  if (from === to) {
    return {
      ok: false,
      code: 'SAME_STATUS',
      message: `This application is already in ${STATUS_LABELS[to]}.`,
    };
  }

  if (isTerminalStatus(from) && isActiveStatus(to)) {
    if (options.reopen) {
      return { ok: true, reopened: true };
    }
    return {
      ok: false,
      code: 'REOPEN_REQUIRED',
      message: `This application is closed as ${STATUS_LABELS[from]}. Reopen it to move it back to ${STATUS_LABELS[to]}.`,
    };
  }

  return { ok: true, reopened: false };
}
