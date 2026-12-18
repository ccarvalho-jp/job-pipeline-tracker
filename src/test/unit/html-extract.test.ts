import { describe, expect, it } from 'vitest';

import {
  cleanPageTitle,
  decodeHtmlEntities,
  extractJobInfoFromHtml,
  extractMetaTags,
  splitJobTitle,
} from '@/server/import/html-extract';

describe('decodeHtmlEntities', () => {
  it('decodes named, numeric and hex entities', () => {
    expect(decodeHtmlEntities('Acme &amp; Co &quot;Labs&quot;')).toBe('Acme & Co "Labs"');
    expect(decodeHtmlEntities('It&#39;s here&#x27;s')).toBe("It's here's");
    expect(decodeHtmlEntities('a&nbsp;b')).toBe('a b');
    expect(decodeHtmlEntities('&unknown; stays')).toBe('&unknown; stays');
  });
});

describe('extractMetaTags', () => {
  it('reads meta tags regardless of attribute order or quoting', () => {
    const html = `
      <meta content="Senior Engineer at Acme" property="og:title">
      <meta property='og:site_name' content='Acme'>
      <meta name=description content=Job-board>
    `;
    const meta = extractMetaTags(html);
    expect(meta.get('og:title')).toBe('Senior Engineer at Acme');
    expect(meta.get('og:site_name')).toBe('Acme');
    expect(meta.get('description')).toBe('Job-board');
  });
});

describe('cleanPageTitle', () => {
  it('strips trailing portal names', () => {
    expect(cleanPageTitle('Senior Backend Engineer - Acme | LinkedIn')).toBe(
      'Senior Backend Engineer - Acme',
    );
    expect(cleanPageTitle('Backend Engineer at Acme | Greenhouse')).toBe('Backend Engineer at Acme');
    expect(cleanPageTitle('Data Engineer · Wellfound')).toBe('Data Engineer');
  });

  it('strips a repeated portal suffix', () => {
    expect(cleanPageTitle('Backend Engineer - Acme | LinkedIn | LinkedIn')).toBe(
      'Backend Engineer - Acme',
    );
  });

  it('keeps meaningful dashes and collapses whitespace', () => {
    expect(cleanPageTitle('  Backend   Engineer — Acme  ')).toBe('Backend Engineer — Acme');
  });
});

describe('splitJobTitle', () => {
  it.each([
    ['Senior Backend Engineer - Acme Corp', { role: 'Senior Backend Engineer', company: 'Acme Corp' }],
    ['Acme Corp - Senior Backend Engineer', { role: 'Senior Backend Engineer', company: 'Acme Corp' }],
    ['Senior Engineer at Acme', { role: 'Senior Engineer', company: 'Acme' }],
    ['Platform Lead @ Acme', { role: 'Platform Lead', company: 'Acme' }],
    ['Acme: Staff Platform Engineer', { company: 'Acme', role: 'Staff Platform Engineer' }],
    [
      'Acme is hiring Senior Backend Engineer in São Paulo, Brazil',
      { role: 'Senior Backend Engineer', company: 'Acme' },
    ],
    [
      'Job Application for Data Engineer at Tidepool Analytics',
      { role: 'Data Engineer', company: 'Tidepool Analytics' },
    ],
    ['Backend Engineer', { role: 'Backend Engineer', company: '' }],
  ])('%s', (title, expected) => {
    expect(splitJobTitle(title)).toEqual(expected);
  });
});

describe('extractJobInfoFromHtml', () => {
  it('prefers og:title and infers the portal from the URL', () => {
    const html = `
      <html><head>
        <title>Backend Engineer | LinkedIn</title>
        <meta property="og:title" content="Senior Backend Engineer - Kestrel Cloud">
      </head><body></body></html>
    `;
    expect(extractJobInfoFromHtml(html, 'https://www.linkedin.com/jobs/view/1')).toEqual({
      pageTitle: 'Senior Backend Engineer - Kestrel Cloud',
      role: 'Senior Backend Engineer',
      company: 'Kestrel Cloud',
      portal: 'LINKEDIN',
    });
  });

  it('falls back to <title> and og:site_name as company', () => {
    const html = `
      <html><head>
        <title>Backend Engineer</title>
        <meta property="og:site_name" content="Aurora Health">
      </head></html>
    `;
    const info = extractJobInfoFromHtml(html, 'https://boards.greenhouse.io/aurora/jobs/1');
    expect(info.role).toBe('Backend Engineer');
    expect(info.company).toBe('Aurora Health');
    expect(info.portal).toBe('GREENHOUSE');
  });

  it('does not use a portal name as the company', () => {
    const html = `
      <html><head>
        <title>Backend Engineer</title>
        <meta property="og:site_name" content="LinkedIn">
      </head></html>
    `;
    const info = extractJobInfoFromHtml(html, 'https://www.linkedin.com/jobs/view/1');
    expect(info.company).toBe('');
  });

  it('decodes entities in titles', () => {
    const html = `<title>Software Engineer&nbsp;&amp; Data - Acme &amp; Co | Gupy</title>`;
    const info = extractJobInfoFromHtml(html, 'https://acme.gupy.io/job/1');
    expect(info.role).toBe('Software Engineer & Data');
    expect(info.company).toBe('Acme & Co');
    expect(info.portal).toBe('GUPY');
  });

  it('returns an empty role when there is no usable title', () => {
    const info = extractJobInfoFromHtml('<html><head></head><body></body></html>', 'https://example.com/job');
    expect(info.role).toBe('');
    expect(info.company).toBe('');
    expect(info.portal).toBe('OTHER');
  });
});