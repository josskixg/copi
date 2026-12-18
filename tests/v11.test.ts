import { describe, expect, test } from 'bun:test';
import { buildHarLog } from '../src/core/network';
import { buildDiagnosticReport, buildSettingsBackup, parseSettingsBackup } from '../src/core/page-utils';
import { HAR_SPEC_VERSION } from '../src/version';

describe('HAR, diagnostic report & settings backup helpers', () => {
  test('buildHarLog outputs valid HAR 1.2 JSON with query params and postData', () => {
    const harRaw = buildHarLog(
      [
        {
          id: 'n1',
          timestamp: 1_700_000_000_000,
          kind: 'fetch',
          method: 'POST',
          url: 'https://api.example.com/login?next=/home',
          status: 200,
          statusText: 'OK',
          durationMs: 42,
          requestHeaders: { 'content-type': 'application/json' },
          requestBody: '{"user":"demo"}',
          responseHeaders: { 'content-type': 'application/json' },
          responseBody: '{"ok":true}',
        },
      ],
      'https://example.com/',
    );
    const har = JSON.parse(harRaw);
    expect(har.log.version).toBe(HAR_SPEC_VERSION);
    expect(har.log.entries.length).toBe(1);
    expect(har.log.entries[0].request.queryString).toEqual([{ name: 'next', value: '/home' }]);
    expect(har.log.entries[0].request.postData.text).toBe('{"user":"demo"}');
    expect(har.log.entries[0].response.content.text).toBe('{"ok":true}');
  });

  test('buildDiagnosticReport masks token previews when maskSecrets is enabled', () => {
    const rep = buildDiagnosticReport({
      domain: 'example.com',
      env: null,
      audit: { score: 80, totalCookies: 1, httpOnlyCount: 0, secureCount: 1, headerBytes: 40, issues: [] },
      tokens: [
        {
          id: 't1',
          source: 'cookie',
          location: 'session',
          kind: 'api-key',
          value: 'sk_live_verysecretvalue12345',
          preview: 'sk_live_verysecretvalue12345',
        },
      ],
      consoleEntries: [{ id: 'c1', timestamp: 1_700_000_000_000, level: 'error', text: 'Boom' }],
      networkEntries: [
        {
          id: 'n1',
          timestamp: 1_700_000_000_000,
          kind: 'fetch',
          method: 'GET',
          url: 'https://example.com/fail',
          status: 500,
          statusText: 'Error',
          durationMs: 12,
          requestHeaders: {},
          requestBody: null,
          responseHeaders: {},
          responseBody: null,
        },
      ],
      maskSecrets: true,
    });
    expect(rep.markdown).not.toContain('verysecretvalue');
    expect(rep.markdown).toContain('sk_l…••••');
    expect(rep.markdown).toContain('Boom');
    expect(rep.markdown).toContain('**500**');
    expect(JSON.parse(rep.json).failedRequests.length).toBe(1);
  });

  test('settings backup roundtrips cleanly and rejects invalid formats', () => {
    const raw = buildSettingsBackup({
      settings: {
        theme: 'dark',
        locale: 'id',
        autoAttachDomains: [],
        protectedDomains: ['example.com'],
        watcherEnabled: false,
        networkEnabled: false,
        consoleEnabled: false,
        maskSecrets: true,
      },
      freezeRules: [],
      mockRules: [
        {
          id: 'm1',
          enabled: true,
          method: 'GET',
          urlPattern: '/api/ping',
          action: 'mock',
          status: 200,
          contentType: 'application/json',
          responseBody: '{"ok":true}',
        },
      ],
      snippets: [],
    });
    const parsed = parseSettingsBackup(raw);
    expect(parsed.format).toBe('copi-settings-backup');
    expect(parsed.settings.protectedDomains).toEqual(['example.com']);
    expect(parsed.mockRules[0].urlPattern).toBe('/api/ping');
    expect(() => parseSettingsBackup('{"format":"other"}')).toThrow();
  });
});
