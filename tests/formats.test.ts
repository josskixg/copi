import { describe, expect, test } from 'bun:test';
import {
  exportCookieHeader,
  exportCurlSnippet,
  exportEditThisCookieJson,
  exportGoNetHttpSnippet,
  exportNetscapeCookiesTxt,
  exportPlaywrightSnippet,
  exportPowerShellSnippet,
  exportPuppeteerSnippet,
  exportPythonRequestsSnippet,
  exportSessionBundle,
  exportSetCookieHeaders,
  parseCurlCommand,
  parseImportText,
} from '../src/core/formats';
import { matchMockRule } from '../src/core/network';
import type { CookieItem } from '../src/types';

const SAMPLE_COOKIES: CookieItem[] = [
  {
    name: 'sid',
    value: 'abc123',
    domain: '.example.com',
    path: '/',
    secure: true,
    httpOnly: true,
    sameSite: 'lax',
    expirationDate: 1_900_000_000,
  },
  {
    name: 'theme',
    value: 'dark',
    domain: 'example.com',
    path: '/app',
    secure: false,
    httpOnly: false,
    sameSite: 'strict',
  },
];

describe('export and import formats', () => {
  test('roundtrips EditThisCookie JSON', () => {
    const json = exportEditThisCookieJson(SAMPLE_COOKIES);
    const parsed = parseImportText(json);
    expect(parsed.kind).toBe('json-cookies');
    expect(parsed.cookies).toHaveLength(2);
    expect(parsed.cookies[0].name).toBe('sid');
    expect(parsed.cookies[0].httpOnly).toBe(true);
  });

  test('roundtrips Netscape cookies.txt including #HttpOnly_ prefix', () => {
    const txt = exportNetscapeCookiesTxt(SAMPLE_COOKIES);
    expect(txt).toContain('#HttpOnly_.example.com');
    const parsed = parseImportText(txt);
    expect(parsed.kind).toBe('netscape');
    expect(parsed.cookies).toHaveLength(2);
    expect(parsed.cookies[0].httpOnly).toBe(true);
    expect(parsed.cookies[0].domain).toBe('.example.com');
    expect(parsed.cookies[1].httpOnly).toBe(false);
  });

  test('roundtrips Copi Session Bundle with localStorage and sessionStorage', () => {
    const bundle = exportSessionBundle({
      origin: 'https://example.com',
      domain: 'example.com',
      cookies: SAMPLE_COOKIES,
      localStorage: { user: 'pookie' },
      sessionStorage: { step: '3' },
    });
    const parsed = parseImportText(bundle);
    expect(parsed.kind).toBe('copi-bundle');
    expect(parsed.cookies).toHaveLength(2);
    expect(parsed.localStorage).toEqual({ user: 'pookie' });
    expect(parsed.sessionStorage).toEqual({ step: '3' });
  });

  test('exports Cookie header, cURL, and Python requests snippets and imports Cookie header', () => {
    const header = exportCookieHeader(SAMPLE_COOKIES);
    expect(header).toBe('sid=abc123; theme=dark');

    const curl = exportCurlSnippet(SAMPLE_COOKIES, 'https://example.com/api');
    expect(curl).toContain("Cookie: sid=abc123; theme=dark");

    const py = exportPythonRequestsSnippet(SAMPLE_COOKIES, 'https://example.com/api');
    expect(py).toContain('import requests');
    expect(py).toContain('"sid": "abc123"');

    const parsed = parseImportText(`Cookie: ${header}`, 'example.com');
    expect(parsed.kind).toBe('cookie-header');
    expect(parsed.cookies).toHaveLength(2);
    expect(parsed.cookies[1].value).toBe('dark');
  });

  test('exports Playwright, Puppeteer, Go, and PowerShell snippets', () => {
    expect(exportPlaywrightSnippet(SAMPLE_COOKIES)).toContain('context.addCookies');
    expect(exportPuppeteerSnippet(SAMPLE_COOKIES, 'https://example.com')).toContain('page.setCookie');
    expect(exportGoNetHttpSnippet(SAMPLE_COOKIES, 'https://example.com')).toContain('http.NewRequest');
    expect(exportPowerShellSnippet(SAMPLE_COOKIES, 'https://example.com')).toContain('Invoke-WebRequest');
  });

  test('parses full cURL command into method, url, headers, body, and cookies', () => {
    const cmd = `curl -X POST 'https://api.example.com/v1/profile' \\\n  -H 'Authorization: Bearer tok123' \\\n  -H 'Cookie: sid=xyz; theme=light' \\\n  --data-raw '{"hello":"world"}'`;
    const parsed = parseCurlCommand(cmd);
    expect(parsed).not.toBeNull();
    expect(parsed!.method).toBe('POST');
    expect(parsed!.url).toBe('https://api.example.com/v1/profile');
    expect(parsed!.headers.Authorization).toBe('Bearer tok123');
    expect(parsed!.body).toBe('{"hello":"world"}');
    expect(parsed!.cookies).toHaveLength(2);
    expect(parsed!.cookies[0].domain).toBe('api.example.com');

    const viaAuto = parseImportText(cmd);
    expect(viaAuto.kind).toBe('curl');
    expect(viaAuto.cookies).toHaveLength(2);

    // Round-trip escaped single quotes produced by exportCurlSnippet
    const quotedCookies: CookieItem[] = [
      { name: 'note', value: "it's ok", domain: 'example.com', path: '/' },
    ];
    const exported = exportCurlSnippet(quotedCookies, 'https://example.com/item');
    const reparsed = parseCurlCommand(exported);
    expect(reparsed).not.toBeNull();
    expect(reparsed!.cookies[0].value).toBe("it's ok");
  });

  test('matches network mock/block rules cleanly', () => {
    const rules = [
      {
        id: 'm1',
        enabled: true,
        method: 'POST',
        urlPattern: '/api/ping',
        action: 'mock' as const,
        status: 201,
        contentType: 'application/json',
        responseBody: '{}',
      },
    ];
    expect(matchMockRule(rules, 'POST', 'https://x.test/api/ping')?.id).toBe('m1');
    expect(matchMockRule(rules, 'GET', 'https://x.test/api/ping')).toBeNull();
  });

  test('roundtrips Set-Cookie response headers and avoids fake attribute cookies', () => {
    const headers = exportSetCookieHeaders(SAMPLE_COOKIES);
    expect(headers).toContain('Set-Cookie: sid=abc123;');
    expect(headers).toContain('HttpOnly');
    expect(headers).toContain('SameSite=Lax');

    const parsed = parseImportText(headers, 'example.com');
    expect(parsed.kind).toBe('set-cookie');
    expect(parsed.cookies).toHaveLength(2);
    expect(parsed.cookies[0].name).toBe('sid');
    expect(parsed.cookies[0].value).toBe('abc123');
    expect(parsed.cookies[0].domain).toBe('.example.com');
    expect(parsed.cookies[0].path).toBe('/');
    expect(parsed.cookies[0].secure).toBe(true);
    expect(parsed.cookies[0].httpOnly).toBe(true);
    expect(parsed.cookies[0].sameSite).toBe('lax');
    expect(parsed.cookies[0].expirationDate).toBe(1_900_000_000);
    expect(parsed.cookies[1].name).toBe('theme');
    expect(parsed.cookies[1].path).toBe('/app');
    expect(parsed.cookies[1].sameSite).toBe('strict');

    // Mixed HTTP response dump + raw Set-Cookie line without prefix (Bug #3 regression)
    const rawLine = 'sid=raw_val; Path=/dashboard; Domain=app.example.com; Max-Age=3600; HttpOnly; Secure; SameSite=None';
    const parsedRaw = parseImportText(rawLine, 'example.com');
    expect(parsedRaw.kind).toBe('set-cookie');
    expect(parsedRaw.cookies).toHaveLength(1);
    expect(parsedRaw.cookies[0].name).toBe('sid');
    expect(parsedRaw.cookies[0].value).toBe('raw_val');
    expect(parsedRaw.cookies[0].path).toBe('/dashboard');
    expect(parsedRaw.cookies[0].domain).toBe('app.example.com');
    expect(parsedRaw.cookies[0].httpOnly).toBe(true);
    expect(parsedRaw.cookies[0].secure).toBe(true);
    expect(parsedRaw.cookies[0].sameSite).toBe('no_restriction');
  });
});
