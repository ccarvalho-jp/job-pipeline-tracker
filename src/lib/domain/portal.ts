export const PORTALS = ['LINKEDIN', 'GUPY', 'GREENHOUSE', 'WELLFOUND', 'OTHER'] as const;

export type Portal = (typeof PORTALS)[number];

export const PORTAL_LABELS: Record<Portal, string> = {
  LINKEDIN: 'LinkedIn',
  GUPY: 'Gupy',
  GREENHOUSE: 'Greenhouse',
  WELLFOUND: 'Wellfound',
  OTHER: 'Other',
};

const PORTAL_HOSTS: ReadonlyArray<{ portal: Portal; suffixes: readonly string[] }> = [
  { portal: 'LINKEDIN', suffixes: ['linkedin.com', 'lnkd.in'] },
  { portal: 'GUPY', suffixes: ['gupy.io'] },
  { portal: 'GREENHOUSE', suffixes: ['greenhouse.io'] },
  { portal: 'WELLFOUND', suffixes: ['wellfound.com'] },
];

function hostMatches(hostname: string, suffix: string): boolean {
  return hostname === suffix || hostname.endsWith(`.${suffix}`);
}

/** Best-effort portal detection from the job URL's hostname. */
export function inferPortalFromUrl(rawUrl: string): Portal {
  let hostname: string;
  try {
    hostname = new URL(rawUrl).hostname.toLowerCase();
  } catch {
    return 'OTHER';
  }

  for (const { portal, suffixes } of PORTAL_HOSTS) {
    if (suffixes.some((suffix) => hostMatches(hostname, suffix))) {
      return portal;
    }
  }
  return 'OTHER';
}
