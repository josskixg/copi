import { describe, expect, test } from 'bun:test';
import {
  exportCookieHeader,
  exportCurlSnippet,
  exportEditThisCookieJson,
  exportNetscapeCookiesTxt,
  exportPythonRequestsSnippet,
  exportSessionBundle,
  parseImportText,
} from '../src/core/formats';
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
});
