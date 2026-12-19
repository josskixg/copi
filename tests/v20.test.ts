import { describe, expect, test } from 'bun:test';
import {
  domainMatchesScope,
  getRegistrableDomain,
  isAuthCookieName,
  mergeCookieLists,
} from '../src/core/cookie-utils';
import {
  buildPythonFromNetwork,
  matchMockRule,
  parseRawXhrHeaders,
  resolveFetchUrl,
  sanitizeReplayHeaders,
  shouldSkipResponseBody,
} from '../src/core/network-utils';
import type { CookieItem } from '../src/types';

describe('v2.0.0 cookie & network engines', () => {
  test('resolves registrable root domain including subdomains and multi-part TLDs', () => {
    expect(getRegistrableDomain('www.instagram.com')).toBe('instagram.com');
    expect(getRegistrableDomain('.i.instagram.com')).toBe('instagram.com');
    expect(getRegistrableDomain('app.service.co.id')).toBe('service.co.id');
    expect(getRegistrableDomain('localhost')).toBe('localhost');
    expect(getRegistrableDomain('127.0.0.1')).toBe('127.0.0.1');

    expect(domainMatchesScope('.instagram.com', 'www.instagram.com', true)).toBe(true);
    expect(domainMatchesScope('i.instagram.com', 'www.instagram.com', true)).toBe(true);
    expect(domainMatchesScope('evil-instagram.com', 'www.instagram.com', true)).toBe(false);
    expect(isAuthCookieName('sessionid')).toBe(true);
    expect(isAuthCookieName('ds_user_id')).toBe(true);
    expect(isAuthCookieName('csrftoken')).toBe(true);
    expect(isAuthCookieName('theme_pref')).toBe(false);
  });

  test('merges cookie lists preserving HttpOnly, storeId, and CHIPS partitionKey', () => {
    const fromGm: CookieItem[] = [
      {
        name: 'sessionid',
        value: 'secret_sess',
        domain: '.instagram.com',
        path: '/',
        httpOnly: true,
        secure: true,
        sameSite: 'no_restriction',
        storeId: '0',
        partitionKey: 'https://instagram.com',
      },
    ];
    const fromDoc: CookieItem[] = [
      { name: 'ds_user_id', value: '12345', domain: 'www.instagram.com', path: '/', httpOnly: false },
      { name: 'sessionid', value: '', domain: 'instagram.com', path: '/', httpOnly: false },
    ];
    const merged = mergeCookieLists(fromGm, fromDoc);
    expect(merged.some((c) => c.name === 'sessionid' && c.httpOnly && c.partitionKey === 'https://instagram.com')).toBe(true);
    expect(merged.some((c) => c.name === 'ds_user_id' && c.value === '12345')).toBe(true);
  });

  test('handles null XHR headers, forbidden replay headers, streaming skip, and regex mocks safely', () => {
    expect(parseRawXhrHeaders(null)).toEqual({});
    expect(parseRawXhrHeaders(undefined)).toEqual({});
    expect(parseRawXhrHeaders('content-type: application/json\r\nx-id: 9')).toEqual({
      'content-type': 'application/json',
      'x-id': '9',
    });

    expect(resolveFetchUrl('https://a.test/1')).toBe('https://a.test/1');
    expect(resolveFetchUrl(new URL('https://a.test/2'))).toBe('https://a.test/2');
    expect(resolveFetchUrl({ url: 'https://a.test/3' })).toBe('https://a.test/3');

    const cleaned = sanitizeReplayHeaders({
      Host: 'evil.test',
      Cookie: 'sid=1',
      Origin: 'https://evil.test',
      'Sec-Fetch-Mode': 'cors',
      Authorization: 'Bearer ok',
      'Content-Type': 'application/json',
    });
    expect(cleaned).toEqual({
      Authorization: 'Bearer ok',
      'Content-Type': 'application/json',
    });

    const sseRes = new Response('data: hi\n\n', { headers: { 'content-type': 'text/event-stream' } });
    expect(shouldSkipResponseBody(sseRes)).toContain('Skipped');
    const jsonRes = new Response('{"ok":true}', { headers: { 'content-type': 'application/json' } });
    expect(shouldSkipResponseBody(jsonRes)).toBe('');

    const regexRules = [
      {
        id: 'rx1',
        enabled: true,
        method: 'GET',
        urlPattern: '^https://api\\.example\\.com/v\\d+/me$',
        isRegex: true,
        action: 'mock' as const,
        status: 200,
        contentType: 'application/json',
        responseBody: '{}',
      },
      {
        id: 'bad-rx',
        enabled: true,
        method: 'ALL',
        urlPattern: '[unclosed',
        isRegex: true,
        action: 'block' as const,
        status: 0,
        contentType: 'application/json',
        responseBody: '',
      },
    ];
    expect(matchMockRule(regexRules, 'GET', 'https://api.example.com/v2/me')?.id).toBe('rx1');
    expect(matchMockRule(regexRules, 'GET', 'https://api.example.com/other')).toBeNull();

    const py = buildPythonFromNetwork({
      id: 'n1',
      timestamp: 0,
      kind: 'fetch',
      method: 'POST',
      url: 'https://api.example.com/login',
      status: 200,
      statusText: 'OK',
      durationMs: 12,
      requestHeaders: { 'Content-Type': 'application/json' },
      requestBody: '{"a":1}',
      responseHeaders: {},
      responseBody: null,
    });
    expect(py).toContain('import requests');
    expect(py).toContain('requests.request("POST"');
  });
});
