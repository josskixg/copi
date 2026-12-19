import { describe, expect, test } from 'bun:test';
import {
  COOKIE_COPY_MODES,
  STORAGE_COPY_MODES,
  formatCookiesForCopy,
  formatStorageForCopy,
  getCookieCopyMeta,
  getStorageCopyMeta,
} from '../src/core/copy-modes';
import { compareSemver, isNewerVersion } from '../src/core/update-check';
import type { CookieItem, StorageEntry } from '../src/types';
import {
  buildCurlFromRawRequest,
  buildFetchFromRawRequest,
  buildPythonFromRawRequest,
  buildRawHeadersRecord,
  clearWebRequests,
  getWebRequests,
  installWebRequestCapture,
  rawRequestMatchesQuery,
  setWebRequestPaused,
} from '../src/entries/ext-webrequest';
import { isDomainInList } from '../src/ui/app-helpers';
import { matchesStorageFilter } from '../src/ui/components/StorageToolbar';

describe('v2.2.2 MV3 webRequest & update checker', () => {
  test('compares semver versions accurately and detects newer releases', () => {
    expect(compareSemver('v2.2.2', '2.2.2')).toBe(0);
    expect(compareSemver('v2.3.0', '2.2.2')).toBe(1);
    expect(compareSemver('v2.2.1', '2.2.2')).toBe(-1);
    expect(compareSemver('v10.0.0', '2.9.9')).toBe(1);
    expect(compareSemver('invalid', '2.2.2')).toBe(0);

    expect(isNewerVersion('v2.2.3', '2.2.2')).toBe(true);
    expect(isNewerVersion('v2.2.2', '2.2.2')).toBe(false);
    expect(isNewerVersion('v2.0.0', '2.2.2')).toBe(false);
  });

  test('preserves multiple Set-Cookie headers, merges Cookie headers, and builds cURL with real Cookie', () => {
    const req = buildRawHeadersRecord([
      { name: 'Host', value: 'www.instagram.com' },
      { name: 'Cookie', value: 'csrftoken=abc' },
      { name: 'Cookie', value: 'sessionid=secret_ho' },
      { name: 'X-IG-App-ID', value: '936619743392459' },
    ]);
    expect(req.cookieHeader).toBe('csrftoken=abc; sessionid=secret_ho');

    const res = buildRawHeadersRecord([
      { name: 'Set-Cookie', value: 'sessionid=new_sess; Path=/; HttpOnly; Secure' },
      { name: 'Set-Cookie', value: 'ds_user_id=12345; Path=/; Secure' },
      { name: 'Content-Type', value: 'application/json' },
    ]);
    expect(res.setCookieLines).toHaveLength(2);
    expect(res.setCookieLines[0]).toContain('HttpOnly');
    expect(res.setCookieLines[1]).toContain('ds_user_id=12345');

    const curl = buildCurlFromRawRequest({
      id: 'wr-1',
      requestId: '1',
      tabId: 1,
      timestamp: 0,
      method: 'GET',
      url: 'https://www.instagram.com/api/v1/accounts/current_user/',
      type: 'xmlhttprequest',
      statusCode: 200,
      statusLine: 'HTTP/1.1 200 OK',
      durationMs: 40,
      requestHeaders: req.map,
      responseHeaders: res.map,
      cookieHeader: req.cookieHeader,
      setCookieLines: res.setCookieLines,
    });
    expect(curl).toContain("Cookie: csrftoken=abc; sessionid=secret_ho");
    expect(curl).not.toContain('Host:');
  });

  test('captures real webRequest lifecycle and falls back cleanly without extraHeaders (Firefox)', () => {
    const handlers: Record<string, ((d: Record<string, unknown>) => void) | undefined> = {};
    const specsSeen: string[][] = [];
    const makeEvent = (name: string, rejectExtra = false) => ({
      addListener: (cb: (d: Record<string, unknown>) => void, _filter: unknown, extra?: string[]) => {
        if (rejectExtra && extra?.includes('extraHeaders')) {
          throw new Error('extraHeaders not supported');
        }
        if (extra) specsSeen.push(extra);
        handlers[name] = cb;
      },
    });
    const prevChrome = (globalThis as { chrome?: unknown }).chrome;
    (globalThis as { chrome?: unknown }).chrome = {
      webRequest: {
        onBeforeSendHeaders: makeEvent('before', true),
        onHeadersReceived: makeEvent('headers', true),
        onCompleted: makeEvent('done'),
        onErrorOccurred: makeEvent('err'),
      },
    };
    try {
      installWebRequestCapture();
      expect(specsSeen.some((s) => s.length === 1 && s[0] === 'requestHeaders')).toBe(true);
      expect(specsSeen.some((s) => s.length === 1 && s[0] === 'responseHeaders')).toBe(true);

      handlers.before?.({
        requestId: 'req-42', tabId: 7, url: 'https://www.instagram.com/api/me', method: 'GET',
        type: 'xmlhttprequest', timeStamp: 1000,
        requestHeaders: [{ name: 'Cookie', value: 'sessionid=ig_secret; csrftoken=xyz' }],
      });
      handlers.headers?.({
        requestId: 'req-42', tabId: 7, url: 'https://www.instagram.com/api/me', method: 'GET',
        type: 'xmlhttprequest', timeStamp: 1030, statusCode: 200, statusLine: 'HTTP/1.1 200 OK',
        responseHeaders: [{ name: 'Set-Cookie', value: 'sessionid=rotated; Path=/; HttpOnly; Secure' }],
      });
      handlers.done?.({ requestId: 'req-42', timeStamp: 1085, statusCode: 200, statusLine: 'HTTP/1.1 200 OK' });

      const tabOnly = getWebRequests(7);
      expect(tabOnly.entries).toHaveLength(1);
      expect(tabOnly.entries[0].cookieHeader).toContain('sessionid=ig_secret');
      expect(tabOnly.entries[0].setCookieLines[0]).toContain('HttpOnly');
      expect(tabOnly.entries[0].durationMs).toBe(85);
      expect(getWebRequests(99).entries).toHaveLength(0);

      setWebRequestPaused(true);
      handlers.before?.({
        requestId: 'req-43', tabId: 7, url: 'https://example.com/ignored', method: 'GET',
        type: 'xmlhttprequest', timeStamp: 2000, requestHeaders: [],
      });
      expect(getWebRequests(7).entries).toHaveLength(1);
      setWebRequestPaused(false);
      clearWebRequests(7);
      expect(getWebRequests(7).entries).toHaveLength(0);
    } finally {
      (globalThis as { chrome?: unknown }).chrome = prevChrome;
    }
  });

  test('formats cookies across all Copy All modes including plain, header, Set-Cookie, Netscape, cURL, Python, Playwright', () => {
    const cookies: CookieItem[] = [
      {
        name: 'sessionid',
        value: 'abc123',
        domain: '.instagram.com',
        path: '/',
        secure: true,
        httpOnly: true,
        hostOnly: false,
        sameSite: 'lax',
        expirationDate: 1900000000,
      },
      {
        name: 'csrftoken',
        value: 'xyz789',
        domain: 'www.instagram.com',
        path: '/',
        secure: true,
        httpOnly: false,
        hostOnly: true,
        sameSite: 'lax',
      },
    ];
    expect(COOKIE_COPY_MODES.length).toBeGreaterThanOrEqual(8);
    expect(getCookieCopyMeta('plain').ext).toBe('txt');
    expect(getCookieCopyMeta('curl').ext).toBe('sh');
    expect(getCookieCopyMeta('python').ext).toBe('py');
    expect(getCookieCopyMeta('playwright').ext).toBe('js');

    expect(JSON.parse(formatCookiesForCopy('json', cookies))).toHaveLength(2);
    expect(formatCookiesForCopy('plain', cookies)).toBe('sessionid=abc123\ncsrftoken=xyz789');
    expect(formatCookiesForCopy('header', cookies)).toBe('Cookie: sessionid=abc123; csrftoken=xyz789');
    expect(formatCookiesForCopy('set-cookie', cookies)).toContain('sessionid=abc123;');
    expect(formatCookiesForCopy('set-cookie', cookies)).toContain('HttpOnly');
    expect(formatCookiesForCopy('netscape', cookies)).toContain('.instagram.com\tTRUE\t/\tTRUE\t1900000000\tsessionid\tabc123');
    expect(formatCookiesForCopy('curl', cookies, 'https://www.instagram.com/')).toContain('sessionid=abc123; csrftoken=xyz789');
    expect(formatCookiesForCopy('python', cookies, 'https://www.instagram.com/')).toContain('import requests');
    expect(formatCookiesForCopy('playwright', cookies)).toContain('addCookies');
    expect(formatCookiesForCopy('puppeteer', cookies, 'https://www.instagram.com/')).toContain('setCookie');
    expect(formatCookiesForCopy('go', cookies, 'https://www.instagram.com/')).toContain('http.Cookie');
    expect(formatCookiesForCopy('powershell', cookies, 'https://www.instagram.com/')).toContain('Invoke-WebRequest');
    expect(COOKIE_COPY_MODES).toHaveLength(11);
  });

  test('builds fetch/Python snippets, searches raw headers, and matches FAB blocklist domains safely', () => {
    const entry = {
      id: 'wr-9',
      requestId: '9',
      tabId: 1,
      timestamp: 0,
      method: 'POST',
      url: 'https://www.instagram.com/api/v1/test',
      type: 'xmlhttprequest',
      statusCode: 403,
      statusLine: 'HTTP/1.1 403 Forbidden',
      durationMs: 25,
      requestHeaders: { Host: 'www.instagram.com', 'X-CSRFToken': 'tok_xyz', Cookie: 'sessionid=ho' },
      responseHeaders: { 'Content-Type': 'application/json', 'X-Trace-Id': 'trace-77' },
      cookieHeader: 'sessionid=ho',
      setCookieLines: ['rur=abc; Path=/; HttpOnly'],
    };
    const fetchCode = buildFetchFromRawRequest(entry);
    expect(fetchCode).toContain("credentials");
    expect(fetchCode).toContain('X-CSRFToken');
    expect(fetchCode).not.toContain('Host');

    const pyCode = buildPythonFromRawRequest(entry);
    expect(pyCode).toContain('import requests');
    expect(pyCode).toContain('sessionid=ho');
    expect(pyCode).not.toContain('Host');

    expect(rawRequestMatchesQuery(entry, 'tok_xyz')).toBe(true);
    expect(rawRequestMatchesQuery(entry, 'trace-77')).toBe(true);
    expect(rawRequestMatchesQuery(entry, '403')).toBe(true);
    expect(rawRequestMatchesQuery(entry, 'rur=abc')).toBe(true);
    expect(rawRequestMatchesQuery(entry, 'unrelated-header')).toBe(false);

    expect(isDomainInList(['instagram.com'], 'www.instagram.com')).toBe(true);
    expect(isDomainInList(['.Instagram.com'], 'instagram.com')).toBe(true);
    expect(isDomainInList(['instagram.com'], 'notinstagram.com')).toBe(false);
    expect(isDomainInList([], 'instagram.com')).toBe(false);

    const jsonEntry = { key: 'cfg', value: '{"ok":true}', size: 11 };
    const tokEntry = { key: 'api_key_demo', value: 'pk_live_123456', size: 14 };
    const bigEntry = { key: 'blob', value: 'x'.repeat(1200), size: 1200 };
    expect(matchesStorageFilter(jsonEntry, 'json', false, false)).toBe(true);
    expect(matchesStorageFilter(tokEntry, 'json', false, false)).toBe(false);
    expect(matchesStorageFilter(tokEntry, 'token', false, false)).toBe(true);
    expect(matchesStorageFilter(jsonEntry, 'pinned', true, false)).toBe(true);
    expect(matchesStorageFilter(jsonEntry, 'frozen', false, true)).toBe(true);
    expect(matchesStorageFilter(bigEntry, 'large', false, false)).toBe(true);
    expect(matchesStorageFilter(jsonEntry, 'large', false, false)).toBe(false);
  });

  test('formats storage across all Copy All modes with CSV escaping and TSV normalization', () => {
    const entries: StorageEntry[] = [
      { key: 'theme', value: 'dark', size: 4 },
      { key: 'note', value: 'hello, "world"\nline2\ttab', size: 24 },
    ];
    expect(STORAGE_COPY_MODES.map((m) => m.id)).toEqual(['json', 'plain', 'js', 'env', 'csv', 'tsv']);
    expect(getStorageCopyMeta('csv').ext).toBe('csv');
    expect(getStorageCopyMeta('env').ext).toBe('env');

    expect(JSON.parse(formatStorageForCopy('json', 'localStorage', entries))).toEqual({
      theme: 'dark',
      note: 'hello, "world"\nline2\ttab',
    });
    expect(formatStorageForCopy('plain', 'localStorage', entries)).toBe('theme=dark\nnote=hello, "world"\nline2\ttab');
    expect(formatStorageForCopy('js', 'sessionStorage', entries)).toContain('sessionStorage.setItem(k, String(v))');
    expect(formatStorageForCopy('env', 'localStorage', entries)).toContain('theme="dark"');
    expect(formatStorageForCopy('env', 'localStorage', entries)).toContain('note="hello, \\"world\\"\\nline2\\ttab"');
    expect(formatStorageForCopy('csv', 'localStorage', entries)).toBe(
      'key,value\ntheme,dark\nnote,"hello, ""world""\nline2\ttab"',
    );
    expect(formatStorageForCopy('tsv', 'localStorage', entries)).toBe(
      'key\tvalue\ntheme\tdark\nnote\thello, "world" line2 tab',
    );
  });
});
