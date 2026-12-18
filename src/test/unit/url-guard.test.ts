import { describe, expect, it } from 'vitest';

import { ImportUrlError } from '@/server/import/url-guard';
import { assertPublicHttpUrl, type LookupFn } from '@/server/import/url-guard';

const publicLookup: LookupFn = async () => [{ address: '93.184.216.34', family: 4 }];

async function expectCode(promise: Promise<unknown>, code: string) {
  const error = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  expect(error).toBeInstanceOf(ImportUrlError);
  expect((error as ImportUrlError).code).toBe(code);
}

describe('assertPublicHttpUrl', () => {
  it('accepts a public http(s) URL', async () => {
    const url = await assertPublicHttpUrl('https://jobs.example.com/role/42', { lookupImpl: publicLookup });
    expect(url.hostname).toBe('jobs.example.com');
  });

  it.each([
    'http://localhost:3000/job',
    'http://localhost./job',
    'http://app.localhost/job',
    'http://printer.local/job',
    'http://metadata.google.internal/computeMetadata/v1/',
    'http://127.0.0.1/job',
    'http://127.9.9.9/job',
    'http://10.0.0.5/job',
    'http://172.16.0.1/job',
    'http://172.31.255.255/job',
    'http://192.168.1.10/job',
    'http://169.254.169.254/latest/meta-data/',
    'http://0.0.0.0/job',
    'http://100.64.0.1/job',
    'http://[::1]/job',
    'http://[fd00::1]/job',
    'http://[fe80::1]/job',
    'http://[::ffff:127.0.0.1]/job',
  ])('blocks private or local address %s', async (raw) => {
    await expectCode(assertPublicHttpUrl(raw, { lookupImpl: publicLookup }), 'BLOCKED');
  });

  it.each([
    'ftp://example.com/job',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'not a url',
  ])('rejects non-http(s) input %s', async (raw) => {
    await expectCode(assertPublicHttpUrl(raw, { lookupImpl: publicLookup }), 'INVALID_URL');
  });

  it('rejects URLs with embedded credentials', async () => {
    await expectCode(
      assertPublicHttpUrl('https://user:pass@example.com/job', { lookupImpl: publicLookup }),
      'BLOCKED',
    );
  });

  it('blocks hostnames that resolve to a private address', async () => {
    const privateLookup: LookupFn = async () => [
      { address: '93.184.216.34', family: 4 },
      { address: '10.1.2.3', family: 4 },
    ];
    await expectCode(
      assertPublicHttpUrl('https://rebind.example.com/job', { lookupImpl: privateLookup }),
      'BLOCKED',
    );
  });

  it('reports DNS failures as DNS_ERROR', async () => {
    const failingLookup: LookupFn = async () => {
      throw new Error('ENOTFOUND');
    };
    await expectCode(
      assertPublicHttpUrl('https://nope.invalid/job', { lookupImpl: failingLookup }),
      'DNS_ERROR',
    );
  });

  it('allows private hosts only when explicitly opted in (tests)', async () => {
    const url = await assertPublicHttpUrl('http://127.0.0.1:4599/job', { allowPrivateHosts: true });
    expect(url.port).toBe('4599');
  });

  it('classifies boundary public addresses as public', async () => {
    const lookup: LookupFn = async () => [{ address: '8.8.8.8', family: 4 }];
    const url = await assertPublicHttpUrl('https://172.15.0.1.example.com/', { lookupImpl: lookup });
    expect(url).toBeTruthy();
    // 172.15.x.x is public (only 172.16-31 is private); literal is not DNS-resolved.
    await expect(assertPublicHttpUrl('http://172.15.0.1/job')).resolves.toBeInstanceOf(URL);
    await expect(assertPublicHttpUrl('http://100.63.0.1/job')).resolves.toBeInstanceOf(URL);
  });
});