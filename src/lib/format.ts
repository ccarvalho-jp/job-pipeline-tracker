/**
 * Display helpers. All date/time formatting is pinned to UTC so server and
 * browser render identical strings (no hydration mismatches), and dates are
 * stored as UTC everywhere.
 */

const dateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
  timeZone: 'UTC',
});

const shortDateFormatter = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const timeFormatter = new Intl.DateTimeFormat('en-US', {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});

function toDate(value: Date | string): Date {
  return value instanceof Date ? value : new Date(value);
}

export function cx(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

/** "Dec 8, 2026" (UTC) */
export function formatDate(value: Date | string): string {
  return dateFormatter.format(toDate(value));
}

/** "Dec 8" (UTC) */
export function formatShortDate(value: Date | string): string {
  return shortDateFormatter.format(toDate(value));
}

/** "Dec 8, 2026 · 14:30 UTC" */
export function formatDateTime(value: Date | string): string {
  const date = toDate(value);
  return `${dateFormatter.format(date)} · ${timeFormatter.format(date)} UTC`;
}

/** "14:30 UTC" */
export function formatTime(value: Date | string): string {
  return `${timeFormatter.format(toDate(value))} UTC`;
}

/** "YYYY-MM-DD" for <input type="date"> */
export function toDateInputValue(value: Date | string): string {
  return toDate(value).toISOString().slice(0, 10);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** 0.425 -> "43%" */
export function formatPercent(rate: number): string {
  return `${Math.round(rate * 100)}%`;
}

/** "2026-12-07" -> "Dec 7" */
export function formatWeekLabel(weekStart: string): string {
  return shortDateFormatter.format(new Date(`${weekStart}T00:00:00.000Z`));
}
