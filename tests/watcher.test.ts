import { describe, expect, test } from 'bun:test';
import { CopiWatcher, parseCookieAssignment } from '../src/core/watcher';

describe('CopiWatcher parsing and domain-scoped freeze', () => {
  test('parseCookieAssignment distinguishes set vs Max-Age=0 / past expires delete', () => {
    expect(parseCookieAssignment('sid=abc123; Path=/; SameSite=Lax')).toEqual({
      name: 'sid',
      value: 'abc123',
      isDeleting: false,
    });
    expect(parseCookieAssignment('sid=; Max-Age=0; Path=/').isDeleting).toBe(true);
    expect(parseCookieAssignment('sid=; expires=Thu, 01 Jan 1970 00:00:00 GMT; Path=/').isDeleting).toBe(true);
  });

  test('isFrozen respects rule domain scope including subdomains', () => {
    const watcher = new CopiWatcher();
    watcher.setRules([
      {
        id: 'r1',
        target: 'cookie',
        key: 'session',
        domain: 'site-a.example',
        lockedValue: 'keep',
        enabled: true,
        createdAt: Date.now(),
      },
    ]);

    expect(watcher.isFrozen('cookie', 'session', 'site-a.example')).toBe(true);
    expect(watcher.isFrozen('cookie', 'session', 'app.site-a.example')).toBe(true);
    expect(watcher.isFrozen('cookie', 'session', 'site-b.example')).toBe(false);
  });
});
