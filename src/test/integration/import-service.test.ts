import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';

import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { importJobFromUrl } from '@/server/import/service';

const jobHtml = `<!doctype html>
<html><head>
  <title>Senior Backend Engineer - Kestrel Cloud | LinkedIn</title>
  <meta property="og:title" content="Senior Backend Engineer - Kestrel Cloud">
</head><body></body></html>`;

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  server = createServer((request, response) => {
    switch (request.url) {
      case '/job':
        response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        response.end(jobHtml);
        break;
      case '/og':
        response.writeHead(200, { 'content-type': 'text/html' });
        response.end(
          '<html><head><meta property="og:title" content="Data Engineer at Tidepool Analytics"></head></html>',
        );
        break;
      case '/redirect':
        response.writeHead(302, { location: '/job' });
        response.end();
        break;
      case '/redirect-chain':
        response.writeHead(301, { location: '/redirect' });
        response.end();
        break;
      case '/redirect-loop':
        response.writeHead(302, { location: '/redirect-loop' });
        response.end();
        break;
      case '/slow':
        setTimeout(() => {
          response.writeHead(200, { 'content-type': 'text/html' });
          response.end(jobHtml);
        }, 1500);
        break;
      case '/pdf':
        response.writeHead(200, { 'content-type': 'application/pdf' });
        response.end('%PDF-1.7');
        break;
      case '/huge':
        response.writeHead(200, { 'content-type': 'text/html' });
        response.end(`<title>Senior Backend Engineer - Acme</title>${'x'.repeat(400_000)}`);
        break;
      case '/notitle':
        response.writeHead(200, { 'content-type': 'text/html' });
        response.end('<html><head></head><body>hello</body></html>');
        break;
      default:
        response.writeHead(404, { 'content-type': 'text/html' });
        response.end('not found');
    }
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

const opts = { allowPrivateHosts: true, timeoutMs: 2000 };

describe('importJobFromUrl (against a local fixture server)', () => {
  it('extracts role and company from the page title', async () => {
    const result = await importJobFromUrl(`${baseUrl}/job`, opts);
    expect(result).toEqual({
      ok: true,
      role: 'Senior Backend Engineer',
      company: 'Kestrel Cloud',
      portal: 'OTHER',
      pageTitle: 'Senior Backend Engineer - Kestrel Cloud',
      sourceUrl: `${baseUrl}/job`,
    });
  });

  it('prefers og:title and understands "Role at Company"', async () => {
    const result = await importJobFromUrl(`${baseUrl}/og`, opts);
    expect(result).toMatchObject({
      ok: true,
      role: 'Data Engineer',
      company: 'Tidepool Analytics',
    });
  });

  it('follows redirects and reports the final URL', async () => {
    const result = await importJobFromUrl(`${baseUrl}/redirect-chain`, opts);
    expect(result).toMatchObject({ ok: true, company: 'Kestrel Cloud', sourceUrl: `${baseUrl}/job` });
  });

  it('stops redirect loops', async () => {
    const result = await importJobFromUrl(`${baseUrl}/redirect-loop`, opts);
    expect(result).toMatchObject({ ok: false, code: 'HTTP_ERROR' });
  });

  it('reports HTTP errors', async () => {
    const result = await importJobFromUrl(`${baseUrl}/missing`, opts);
    expect(result).toMatchObject({ ok: false, code: 'HTTP_ERROR' });
    if (!result.ok) expect(result.message).toContain('HTTP 404');
  });

  it('rejects non-HTML responses', async () => {
    const result = await importJobFromUrl(`${baseUrl}/pdf`, opts);
    expect(result).toMatchObject({ ok: false, code: 'NOT_HTML' });
  });

  it('times out slow pages', async () => {
    const result = await importJobFromUrl(`${baseUrl}/slow`, { allowPrivateHosts: true, timeoutMs: 120 });
    expect(result).toMatchObject({ ok: false, code: 'TIMEOUT' });
  });

  it('caps how much HTML it reads', async () => {
    const result = await importJobFromUrl(`${baseUrl}/huge`, opts);
    expect(result).toMatchObject({ ok: true, role: 'Senior Backend Engineer', company: 'Acme' });
  });

  it('reports pages without a usable title', async () => {
    const result = await importJobFromUrl(`${baseUrl}/notitle`, opts);
    expect(result).toMatchObject({ ok: false, code: 'EMPTY_TITLE' });
  });

  it('blocks private hosts unless explicitly allowed (SSRF guard)', async () => {
    const blocked = await importJobFromUrl(`${baseUrl}/job`);
    expect(blocked).toMatchObject({ ok: false, code: 'BLOCKED' });
  });

  it('rejects invalid URLs', async () => {
    const result = await importJobFromUrl('not a url');
    expect(result).toMatchObject({ ok: false, code: 'INVALID_URL' });
  });
});