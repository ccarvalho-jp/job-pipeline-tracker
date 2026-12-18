import { z } from 'zod';

import { addDays, parseDateOnly, startOfUtcDay } from '@/lib/domain/dates';
import { PORTALS } from '@/lib/domain/portal';
import { APPLICATION_STATUSES } from '@/lib/domain/status';
import { isHttpUrl } from '@/lib/validation/url';

const emptyToNull = (value: unknown): unknown =>
  typeof value === 'string' && value.trim() === '' ? null : value;

function optionalText(max: number, label: string) {
  return z.preprocess(
    emptyToNull,
    z
      .string()
      .trim()
      .max(max, `${label} must be at most ${max} characters.`)
      .nullable()
      .optional(),
  );
}

const optionalUrl = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .max(2048, 'URL is too long.')
    .refine(isHttpUrl, 'Enter a valid http(s) URL.')
    .nullable()
    .optional(),
);

/** Date-only string "YYYY-MM-DD"; up to one day ahead to tolerate time zones. */
const appliedAtSchema = z
  .string()
  .refine((value) => parseDateOnly(value) !== null, 'Use a valid date (YYYY-MM-DD).')
  .refine((value) => {
    const parsed = parseDateOnly(value);
    if (!parsed) return false;
    const latest = addDays(startOfUtcDay(new Date()), 1);
    return parsed.getTime() <= latest.getTime();
  }, 'Applied date cannot be in the future.');

const optionalResumeId = z.preprocess(
  emptyToNull,
  z.string().trim().min(1).max(64).nullable().optional(),
);

const applicationFields = {
  company: z.string().trim().min(1, 'Company is required.').max(120, 'Company is too long.'),
  role: z.string().trim().min(1, 'Role is required.').max(140, 'Role is too long.'),
  portal: z.enum(PORTALS, { message: 'Pick a portal.' }),
  url: optionalUrl,
  stack: optionalText(300, 'Stack'),
  salary: optionalText(80, 'Salary'),
  appliedAt: appliedAtSchema,
  notes: optionalText(5000, 'Notes'),
  resumeVersionId: optionalResumeId,
};

export const applicationCreateSchema = z.object({
  ...applicationFields,
  status: z.enum(APPLICATION_STATUSES).default('APPLIED'),
});

export const applicationUpdateSchema = z
  .object(applicationFields)
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one field to update.',
  });

export const statusChangeSchema = z.object({
  status: z.enum(APPLICATION_STATUSES, { message: 'Pick a status.' }),
  reopen: z.boolean().optional(),
});

export const followUpCreateSchema = z.object({
  dueAt: z
    .string()
    .refine((value) => !Number.isNaN(Date.parse(value)), 'Pick a valid date and time.')
    .refine((value) => {
      const year = new Date(value).getUTCFullYear();
      return year >= 2020 && year <= 2100;
    }, 'Pick a valid date and time.'),
  note: optionalText(300, 'Note'),
});

export const followUpUpdateSchema = z.object({
  done: z.boolean(),
});

export type ApplicationCreateInput = z.infer<typeof applicationCreateSchema>;
export type ApplicationUpdateInput = z.infer<typeof applicationUpdateSchema>;
export type StatusChangeInput = z.infer<typeof statusChangeSchema>;
export type FollowUpCreateInput = z.infer<typeof followUpCreateSchema>;
