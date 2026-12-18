export const IMPORT_FAILURE_CODES = [
  'INVALID_URL',
  'BLOCKED',
  'DNS_ERROR',
  'TIMEOUT',
  'HTTP_ERROR',
  'NOT_HTML',
  'NETWORK',
  'EMPTY_TITLE',
] as const;

export type ImportFailureCode = (typeof IMPORT_FAILURE_CODES)[number];