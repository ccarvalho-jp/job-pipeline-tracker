import { PORTAL_LABELS, inferPortalFromUrl, type Portal } from '@/lib/domain/portal';

export type ExtractedJob = {
  pageTitle: string;
  role: string;
  company: string;
  portal: Portal;
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

export function decodeHtmlEntities(value: string): string {
  return value.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, entity: string) => {
    const key = entity.toLowerCase();
    if (key.startsWith('#x')) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (key.startsWith('#')) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[key] ?? match;
  });
}

function extractAttributes(tag: string): Map<string, string> {
  const attributes = new Map<string, string>();
  const pattern = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(tag)) !== null) {
    const name = match[1]?.toLowerCase();
    const value = match[2] ?? match[3] ?? match[4] ?? '';
    if (name) attributes.set(name, value);
  }
  return attributes;
}

/** All <meta property|name="..."> values, decoded and lower-cased keys. */
export function extractMetaTags(html: string): Map<string, string> {
  const tags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const map = new Map<string, string>();
  for (const tag of tags) {
    const attributes = extractAttributes(tag);
    const key = attributes.get('property') ?? attributes.get('name');
    const content = attributes.get('content');
    if (key && content !== undefined) {
      map.set(key.trim().toLowerCase(), decodeHtmlEntities(content).trim());
    }
  }
  return map;
}

export function extractTitleTag(html: string): string | null {
  const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return match?.[1] ?? null;
}

const SITE_SUFFIX =
  /\s*[|\-–—·]\s*(linkedin|gupy|greenhouse|wellfound|glassdoor|indeed|vagas\.com|infojobs)\s*$/i;

export function cleanPageTitle(raw: string): string {
  let title = decodeHtmlEntities(raw).replace(/\s+/g, ' ').trim();
  // Some pages repeat the portal name ("... | LinkedIn | LinkedIn").
  for (let i = 0; i < 2; i += 1) {
    const next = title.replace(SITE_SUFFIX, '').trim();
    if (next === title) break;
    title = next;
  }
  return title.slice(0, 300);
}

const ROLE_KEYWORDS =
  /\b(engineer|developer|designer|manager|analyst|scientist|architect|lead|intern|internship|director|specialist|consultant|administrator|programmer|devops|sre|qa|tester|estagi[aá]rio|desenvolvedor|engenheiro|analista|gerente|coordenador|arquiteto|product|produto|recruiter|recrutador)\b/i;

function trimValue(value: string, max: number): string {
  return value.replace(/\s+/g, ' ').trim().slice(0, max);
}

/**
 * Best-effort company/role split from a page title. Heuristics only — the user
 * reviews and edits every field before saving.
 */
export function splitJobTitle(cleanedTitle: string): { role: string; company: string } {
  const title = cleanedTitle.trim();

  const jobApplication = title.match(/^job application for\s+(.+?)\s+at\s+(.+)$/i);
  if (jobApplication) {
    return { role: jobApplication[1]!.trim(), company: jobApplication[2]!.trim() };
  }

  const hiring = title.match(/^(.+?)\s+is hiring\s+(?:an?\s+)?(.+)$/i);
  if (hiring) {
    // LinkedIn often appends the location: "Senior Engineer in São Paulo, BR".
    const role = hiring[2]!.replace(/\s+in\s+[^,]+(?:,\s*.+)?$/i, '').trim();
    return { role, company: hiring[1]!.trim() };
  }

  const atCompany = title.match(/^(.+?)\s+(?:at|@)\s+(.+)$/i);
  if (atCompany) {
    return { role: atCompany[1]!.trim(), company: atCompany[2]!.trim() };
  }

  const colon = title.match(/^([^:]{1,60}):\s*(.+)$/);
  if (colon) {
    return { company: colon[1]!.trim(), role: colon[2]!.trim() };
  }

  const separated = title.match(/^(.+?)\s+[-–—|·]\s+(.+)$/);
  if (separated) {
    const left = separated[1]!.trim();
    const right = separated[2]!.trim();
    const leftIsRole = ROLE_KEYWORDS.test(left);
    const rightIsRole = ROLE_KEYWORDS.test(right);

    if (rightIsRole && !leftIsRole) return { role: right, company: left };
    if (leftIsRole && !rightIsRole) return { role: left, company: right };
    // Default to the common "Title - Company" convention.
    return { role: left, company: right };
  }

  return { role: title, company: '' };
}

export function extractJobInfoFromHtml(html: string, url: string): ExtractedJob {
  const meta = extractMetaTags(html);
  const rawTitle =
    meta.get('og:title') ??
    extractTitleTag(html) ??
    meta.get('twitter:title') ??
    '';

  const pageTitle = cleanPageTitle(rawTitle);
  const { role, company } = splitJobTitle(pageTitle);

  const siteName = meta.get('og:site_name')?.trim() ?? '';
  const knownPortalNames = Object.values(PORTAL_LABELS).map((label) => label.toLowerCase());
  const siteNameIsPortal = knownPortalNames.includes(siteName.toLowerCase());

  return {
    pageTitle,
    role: trimValue(role, 140),
    company: trimValue(company || (siteNameIsPortal ? '' : siteName), 120),
    portal: inferPortalFromUrl(url),
  };
}