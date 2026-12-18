import { describe, expect, it } from 'vitest';

import {
  APPLICATION_STATUSES,
  STATUS_LABELS,
  evaluateTransition,
  isActiveStatus,
  isResponseStatus,
  isTerminalStatus,
  type ApplicationStatus,
} from '@/lib/domain/status';

describe('status funnel rules', () => {
  it('lists the five stages in funnel order', () => {
    expect(APPLICATION_STATUSES).toEqual(['APPLIED', 'SCREENING', 'INTERVIEW', 'OFFER', 'REJECTED']);
    expect(STATUS_LABELS.OFFER).toBe('Offer');
  });

  it('classifies active, terminal and response stages', () => {
    expect(isActiveStatus('APPLIED')).toBe(true);
    expect(isActiveStatus('SCREENING')).toBe(true);
    expect(isActiveStatus('INTERVIEW')).toBe(true);
    expect(isActiveStatus('OFFER')).toBe(false);
    expect(isActiveStatus('REJECTED')).toBe(false);

    expect(isTerminalStatus('OFFER')).toBe(true);
    expect(isTerminalStatus('REJECTED')).toBe(true);
    expect(isTerminalStatus('INTERVIEW')).toBe(false);

    expect(isResponseStatus('SCREENING')).toBe(true);
    expect(isResponseStatus('INTERVIEW')).toBe(true);
    expect(isResponseStatus('OFFER')).toBe(true);
    expect(isResponseStatus('APPLIED')).toBe(false);
    expect(isResponseStatus('REJECTED')).toBe(false);
  });

  it.each([
    ['APPLIED', 'SCREENING'],
    ['APPLIED', 'INTERVIEW'],
    ['APPLIED', 'OFFER'],
    ['APPLIED', 'REJECTED'],
    ['SCREENING', 'INTERVIEW'],
    ['SCREENING', 'APPLIED'],
    ['SCREENING', 'OFFER'],
    ['SCREENING', 'REJECTED'],
    ['INTERVIEW', 'OFFER'],
    ['INTERVIEW', 'REJECTED'],
    ['INTERVIEW', 'SCREENING'],
    ['OFFER', 'REJECTED'],
    ['REJECTED', 'OFFER'],
  ] satisfies Array<[ApplicationStatus, ApplicationStatus]>)(
    'allows %s → %s without reopening',
    (from, to) => {
      expect(evaluateTransition(from, to)).toEqual({ ok: true, reopened: false });
    },
  );

  it('rejects moving a card to the column it is already in', () => {
    for (const status of APPLICATION_STATUSES) {
      const decision = evaluateTransition(status, status);
      expect(decision.ok).toBe(false);
      if (!decision.ok) expect(decision.code).toBe('SAME_STATUS');
    }
    const forced = evaluateTransition('APPLIED', 'APPLIED', { reopen: true });
    expect(forced.ok).toBe(false);
  });

  it.each([
    ['OFFER', 'APPLIED'],
    ['OFFER', 'SCREENING'],
    ['OFFER', 'INTERVIEW'],
    ['REJECTED', 'APPLIED'],
    ['REJECTED', 'SCREENING'],
    ['REJECTED', 'INTERVIEW'],
  ] satisfies Array<[ApplicationStatus, ApplicationStatus]>)(
    'requires an explicit reopen to leave a terminal stage: %s → %s',
    (from, to) => {
      const blocked = evaluateTransition(from, to);
      expect(blocked.ok).toBe(false);
      if (!blocked.ok) expect(blocked.code).toBe('REOPEN_REQUIRED');

      expect(evaluateTransition(from, to, { reopen: true })).toEqual({ ok: true, reopened: true });
    },
  );
});
