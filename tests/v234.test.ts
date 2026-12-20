import { describe, expect, test } from 'bun:test';
import {
  applyTabClosedMarker,
  hasTabClosedMarker,
  isExtensionTabClosed,
  isTopWindow,
  setExtensionTabClosed,
} from '../src/core/tab-state';
import { CopiNetworkHook } from '../src/core/network';
import { extractQueryParams } from '../src/ui/components/NetworkDetailCards';

describe('v2.3.4 iframe guard, per-tab close state & network capture details', () => {
  test('isTopWindow rejects iframes and cross-origin SecurityError', () => {
    const prevWin = (globalThis as { window?: unknown }).window;
    try {
      const same = {};
      (globalThis as { window?: unknown }).window = { self: same, top: same };
      expect(isTopWindow()).toBe(true);

      (globalThis as { window?: unknown }).window = { self: {}, top: {} };
      expect(isTopWindow()).toBe(false);

      const throwing = {};
      Object.defineProperty(throwing, 'top', {
        get() {
          throw new Error('Blocked a frame with origin from accessing a cross-origin frame.');
        },
      });
      (globalThis as { window?: unknown }).window = throwing;
      expect(isTopWindow()).toBe(false);
    } finally {
      (globalThis as { window?: unknown }).window = prevWin;
    }
  });

  test('applyTabClosedMarker preserves host window.name and is idempotent', () => {
    expect(hasTabClosedMarker('')).toBe(false);
    const closedEmpty = applyTabClosedMarker('', true);
    expect(hasTabClosedMarker(closedEmpty)).toBe(true);
    expect(applyTabClosedMarker(closedEmpty, true)).toBe(closedEmpty);
    expect(applyTabClosedMarker(closedEmpty, false)).toBe('');

    const withSiteName = applyTabClosedMarker('oauth_popup_1', true);
    expect(withSiteName).toContain('oauth_popup_1');
    expect(hasTabClosedMarker(withSiteName)).toBe(true);
    expect(applyTabClosedMarker(withSiteName, false)).toBe('oauth_popup_1');
  });

  test('tracks extension closed tabId independently', () => {
    setExtensionTabClosed(101, true);
    expect(isExtensionTabClosed(101)).toBe(true);
    expect(isExtensionTabClosed(202)).toBe(false);
    setExtensionTabClosed(101, false);
    expect(isExtensionTabClosed(101)).toBe(false);
  });

  test('extractQueryParams parses query string pairs cleanly', () => {
    expect(extractQueryParams('https://api.example.com/v1/items?page=2&tag=a&tag=b')).toEqual([
      ['page', '2'],
      ['tag', 'a'],
      ['tag', 'b'],
    ]);
    expect(extractQueryParams('https://api.example.com/v1/plain')).toEqual([]);
  });

  test('fetch hook emits immediately and upserts responseBody without duplicating entries', async () => {
    const prevWin = (globalThis as { window?: unknown }).window;
    const prevFetch = (globalThis as { fetch?: unknown }).fetch;
    const fakeWin: Record<string, unknown> = {
      fetch: async () =>
        new Response(JSON.stringify({ ok: true, user: 'pookie' }), {
          status: 200,
          statusText: 'OK',
          headers: { 'content-type': 'application/json', 'x-trace': 'tr-1' },
        }),
    };
    (globalThis as { window?: unknown }).window = fakeWin;

    const hook = new CopiNetworkHook();
    hook.install();
    try {
      const wrapped = fakeWin.fetch as typeof fetch;
      const res = await wrapped('https://api.example.com/save?mode=fast', {
        method: 'POST',
        headers: { 'x-csrf-token': 'csrf_99', 'content-type': 'application/json' },
        body: JSON.stringify({ hello: 'world' }),
      });
      expect(res.status).toBe(200);
      await new Promise((r) => setTimeout(r, 20));
      const entries = hook.getEntries();
      expect(entries).toHaveLength(1);
      expect(entries[0].url).toBe('https://api.example.com/save?mode=fast');
      expect(entries[0].requestHeaders['x-csrf-token']).toBe('csrf_99');
      expect(entries[0].requestBody).toBe('{"hello":"world"}');
      expect(entries[0].responseHeaders['x-trace']).toBe('tr-1');
      expect(entries[0].responseBody).toContain('"pookie"');
    } finally {
      hook.uninstall();
      (globalThis as { window?: unknown }).window = prevWin;
      (globalThis as { fetch?: unknown }).fetch = prevFetch;
    }
  });

  test('clear() discards delayed fetch responseBody so cleared entries never reappear', async () => {
    const prevWin = (globalThis as { window?: unknown }).window;
    const prevFetch = (globalThis as { fetch?: unknown }).fetch;
    let releaseBody!: () => void;
    const fakeWin: Record<string, unknown> = {
      fetch: async () => {
        const stream = new ReadableStream({
          start(controller) {
            releaseBody = () => {
              controller.enqueue(new TextEncoder().encode('{"stale":true}'));
              controller.close();
            };
          },
        });
        return new Response(stream, {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      },
    };
    (globalThis as { window?: unknown }).window = fakeWin;

    const hook = new CopiNetworkHook();
    hook.install();
    try {
      const wrapped = fakeWin.fetch as typeof fetch;
      await wrapped('https://api.example.com/slow');
      expect(hook.getEntries()).toHaveLength(1);
      hook.clear();
      expect(hook.getEntries()).toHaveLength(0);
      releaseBody();
      await new Promise((r) => setTimeout(r, 25));
      expect(hook.getEntries()).toHaveLength(0);
    } finally {
      hook.uninstall();
      (globalThis as { window?: unknown }).window = prevWin;
      (globalThis as { fetch?: unknown }).fetch = prevFetch;
    }
  });
});
