import { lookup as defaultLookup } from 'node:dns/promises';
import { isIP } from 'node:net';

import type { ImportFailureCode } from './types';

export class ImportUrlError extends Error {
  constructor(
    public readonly code: ImportFailureCode,
    message: string,
  ) {
    super(message);
    this.name = 'ImportUrlError';
  }
}

const PRIVATE_IPV4_PATTERNS = [
  /^0\./,
  /^10\./,
  /^127\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
];

export function isPrivateIpv4(address: string): boolean {
  return PRIVATE_IPV4_PATTERNS.some((pattern) => pattern.test(address));
}

export function isPrivateIpv6(address: string): boolean {
  const normalized = address.toLowerCase().replace(/^\[|\]$/g, '');
  if (normalized === '::' || normalized === '::1') return true;
  if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
    return true;
  }
  // IPv4-mapped IPv6 can be dotted (::ffff:127.0.0.1) or hex (::ffff:7f00:1).
  if (normalized.startsWith('::ffff:')) {
    const tail = normalized.slice('::ffff:'.length);
    if (/^\d+\.\d+\.\d+\.\d+$/.test(tail)) return isPrivateIpv4(tail);
    const groups = tail.split(':');
    if (groups.length === 2) {
      const high = Number.parseInt(groups[0] ?? '', 16);
      const low = Number.parseInt(groups[1] ?? '', 16);
      if (Number.isFinite(high) && Number.isFinite(low)) {
        const ipv4 = [high >> 8, high & 0xff, low >> 8, low & 0xff].join('.');
        return isPrivateIpv4(ipv4);
      }
    }
  }
  return false;
}

export function isPrivateAddress(address: string): boolean {
  const family = isIP(address.replace(/^\[|\]$/g, ''));
  if (family === 4) return isPrivateIpv4(address);
  if (family === 6) return isPrivateIpv6(address);
  return false;
}

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'metadata.google.internal',
  'metadata',
  'instance-data',
]);

export function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (BLOCKED_HOSTNAMES.has(host)) return true;
  return (
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa')
  );
}

export type LookupFn = (
  hostname: string,
  options: { all: true; verbatim: true },
) => Promise<Array<{ address: string; family: number }>>;

export type UrlGuardOptions = {
  /** Test-only escape hatch for fixture servers on 127.0.0.1. Never set in production. */
  allowPrivateHosts?: boolean;
  lookupImpl?: LookupFn;
};

/**
 * Only public http(s) pages can be imported. Blocks localhost, private and
 * link-local ranges (cloud metadata), including DNS names that resolve to a
 * private address, to prevent SSRF from the server side.
 */
export async function assertPublicHttpUrl(
  raw: string,
  options: UrlGuardOptions = {},
): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new ImportUrlError('INVALID_URL', 'Enter a valid http(s) URL.');
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new ImportUrlError('INVALID_URL', 'Only http(s) links can be imported.');
  }

  if (url.username || url.password) {
    throw new ImportUrlError('BLOCKED', 'Links with credentials are not allowed.');
  }

  if (options.allowPrivateHosts) return url;

  const hostname = url.hostname.replace(/^\[|\]$/g, '');

  if (isBlockedHostname(hostname)) {
    throw new ImportUrlError('BLOCKED', 'That address is not allowed.');
  }

  if (isIP(hostname)) {
    if (isPrivateAddress(hostname)) {
      throw new ImportUrlError('BLOCKED', 'That address is not allowed.');
    }
    return url;
  }

  const lookup: LookupFn = options.lookupImpl ?? defaultLookup;
  let addresses: Array<{ address: string }>;
  try {
    addresses = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new ImportUrlError('DNS_ERROR', 'We could not find that page.');
  }

  if (addresses.length === 0) {
    throw new ImportUrlError('DNS_ERROR', 'We could not find that page.');
  }

  if (addresses.some((entry) => isPrivateAddress(entry.address))) {
    throw new ImportUrlError('BLOCKED', 'That address is not allowed.');
  }

  return url;
}