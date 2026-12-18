import type { Portal } from '@/lib/domain/portal';

import { extractJobInfoFromHtml } from './html-extract';
import type { ImportFailureCode } from './types';
import { ImportUrlError, assertPublicHttpUrl, type LookupFn } from './url-guard';

export type ImportResult =
  | {
      ok: true;
      role: string;
      company: string;
      portal: Portal;
      pageTitle: string;
      sourceUrl: string;
    }
  | {
      ok: false;
      code: ImportFailureCode;
      message: string;
    };

export type ImportOptions = {
  fetchImpl?: typeof fetch;
  lookupImpl?: LookupFn;
  /** Test-only. Allows fixture servers on private hosts. */
  allowPrivateHosts?: boolean;
  timeoutMs?: number;
};

const MAX_BYTES = 256 * 1024;
const MAX_REDIRECTS = 3;
const DEFAULT_TIMEOUT_MS = 5_000;

const FAILURE_MESSAGES: Record<ImportFailureCode, string> = {
  INVALID_URL: 'Enter a valid http(s) URL.',
  BLOCKED: 'That address is not allowed.',
  DNS_ERROR: 'We could not find that page.',
  TIMEOUT: 'The page took too long to respond.',
  HTTP_ERROR: 'The page refused the request.',
  NOT_HTML: 'That link is not an HTML job page.',
  NETWORK: 'We could not reach that page.',
  EMPTY_TITLE: 'The page did not expose a title we could read.',
};

function fail(code: ImportFailureCode, message?: string): ImportResult {
  return { ok: false, code, message: message ?? FAILURE_MESSAGES[code] };
}

async function readCapped(response: Response, maxBytes: number): Promise<string> {
  if (!response.body) {
    const text = await response.text();
    return text.slice(0, maxBytes);
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;

    if (total + value.length >= maxBytes) {
      chunks.push(value.subarray(0, maxBytes - total));
      total = maxBytes;
      await reader.cancel().catch(() => undefined);
      break;
    }

    chunks.push(value);
    total += value.length;
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

/**
 * Reads a job page title and best-effort company/role. No login, no scraping
 * of logged-in portals, no bypass of blocks — any failure is reported so the
 * UI can fall back to manual entry.
 */
export async function importJobFromUrl(
  rawUrl: string,
  options: ImportOptions = {},
): Promise<ImportResult> {
  const timeoutMs = Math.max(
    50,
    options.timeoutMs ?? (Number(process.env.IMPORT_TIMEOUT_MS) || DEFAULT_TIMEOUT_MS),
  );
  const fetchImpl = options.fetchImpl ?? fetch;
  const deadline = Date.now() + timeoutMs;

  const guardOptions = {
    ...(options.allowPrivateHosts ? { allowPrivateHosts: true as const } : {}),
    ...(options.lookupImpl ? { lookupImpl: options.lookupImpl } : {}),
  };

  try {
    let url = await assertPublicHttpUrl(rawUrl, guardOptions);

    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) return fail('TIMEOUT');

      const response = await fetchImpl(url, {
        method: 'GET',
        redirect: 'manual',
        signal: AbortSignal.timeout(remaining),
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'User-Agent': 'JobPipelineTracker/1.0 (+url-import; no cookies)',
        },
      });

      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get('location');
        if (!location) return fail('HTTP_ERROR', 'The page redirected without a destination.');
        if (hop === MAX_REDIRECTS) return fail('HTTP_ERROR', 'The page redirected too many times.');

        const next = new URL(location, url).toString();
        url = await assertPublicHttpUrl(next, guardOptions);
        continue;
      }

      if (!response.ok) {
        return fail('HTTP_ERROR', `The page responded with HTTP ${response.status}.`);
      }

      const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
      if (!contentType.includes('text/html') && !contentType.includes('application/xhtml')) {
        return fail('NOT_HTML');
      }

      const html = await readCapped(response, MAX_BYTES);
      const info = extractJobInfoFromHtml(html, url.toString());

      if (!info.role) return fail('EMPTY_TITLE');

      return {
        ok: true,
        role: info.role,
        company: info.company,
        portal: info.portal,
        pageTitle: info.pageTitle,
        sourceUrl: url.toString(),
      };
    }

    return fail('HTTP_ERROR', 'The page redirected too many times.');
  } catch (error) {
    if (error instanceof ImportUrlError) {
      return fail(error.code, error.message);
    }
    if (error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
      return fail('TIMEOUT');
    }
    return fail('NETWORK');
  }
}