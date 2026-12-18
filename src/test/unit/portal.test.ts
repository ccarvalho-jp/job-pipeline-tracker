import { describe, expect, it } from 'vitest';

import { inferPortalFromUrl } from '@/lib/domain/portal';

describe('inferPortalFromUrl', () => {
  it.each([
    ['https://www.linkedin.com/jobs/view/123456/', 'LINKEDIN'],
    ['https://br.linkedin.com/jobs/view/123456', 'LINKEDIN'],
    ['https://lnkd.in/abc123', 'LINKEDIN'],
    ['https://acme.gupy.io/job/abc', 'GUPY'],
    ['https://gupy.io/jobs/1', 'GUPY'],
    ['https://boards.greenhouse.io/acme/jobs/123', 'GREENHOUSE'],
    ['https://job-boards.greenhouse.io/acme/jobs/123', 'GREENHOUSE'],
    ['https://wellfound.com/jobs/123-engineer', 'WELLFOUND'],
    ['https://www.wellfound.com/jobs/123', 'WELLFOUND'],
    ['https://careers.example.com/jobs/42', 'OTHER'],
    ['https://www.linkedin.com.evil.example/jobs/1', 'OTHER'],
    ['https://notlinkedin.com/jobs/1', 'OTHER'],
    ['not a url', 'OTHER'],
  ])('%s → %s', (url, expected) => {
    expect(inferPortalFromUrl(url)).toBe(expected);
  });
});
