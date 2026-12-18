import { z } from 'zod';

import { isHttpUrl } from '@/lib/validation/url';

export const importUrlSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1, 'Paste the job URL first.')
    .max(2048, 'URL is too long.')
    .refine(isHttpUrl, 'Enter a valid http(s) URL.'),
});

export type ImportUrlInput = z.infer<typeof importUrlSchema>;
