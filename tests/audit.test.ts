import { describe, expect, test } from 'bun:test';
import { auditCookies, estimateCookieHeaderBytes } from '../src/core/audit';
import type { CookieItem } from '../src/types';

function makeJwt(header: object, payload: object): string {
  const b64u = (obj: object) =>
    Buffer.from(JSON.stringify(obj)).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${b64u(header)}.${b64u(payload)}.sig_test_123456`;
}

describe('cookie security & health audit', () => {
  test('flags SameSite=None without Secure, missing HttpOnly on auth cookie, duplicate names, and alg:none JWT', () => {
    const nowMs = 1_700_000_000_000;
    const cookies: CookieItem[] = [
      {
        name: 'session_id',
        value: makeJwt({ alg: 'none', typ: 'JWT' }, { sub: 'u1', exp: 1_699_990_000 }),
        domain: 'example.com',
        path: '/',
        httpOnly: false,
        secure: false,
        sameSite: 'no_restriction',
      },
      {
        name: 'session_id',
        value: 'other',
        domain: '.example.com',
        path: '/api',
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
      },
    ];

    const report = auditCookies(cookies, nowMs);
    expect(report.score).toBeLessThan(60);
    expect(report.issues.some((i) => i.code === 'SAMESITE_NONE_INSECURE')).toBe(true);
    expect(report.issues.some((i) => i.code === 'AUTH_MISSING_HTTPONLY')).toBe(true);
    expect(report.issues.some((i) => i.code === 'DUPLICATE_NAME')).toBe(true);
    expect(report.issues.some((i) => i.code === 'JWT_ALG_NONE')).toBe(true);
    expect(report.issues.some((i) => i.code === 'JWT_EXPIRED')).toBe(true);
  });

  test('detects cookie header over 4KB limit', () => {
    const cookies: CookieItem[] = [
      { name: 'big', value: 'x'.repeat(4200), domain: 'example.com', path: '/', secure: true, httpOnly: true, sameSite: 'lax' },
    ];
    expect(estimateCookieHeaderBytes(cookies)).toBeGreaterThan(4096);
    const report = auditCookies(cookies);
    expect(report.issues.some((i) => i.code === 'HEADER_OVER_4KB')).toBe(true);
  });

  test('does not flag same cookie name on unrelated domains as duplicate', () => {
    const cookies: CookieItem[] = [
      { name: 'sid', value: 'a', domain: 'alpha.test', path: '/', secure: true, httpOnly: true, sameSite: 'lax' },
      { name: 'sid', value: 'b', domain: 'beta.test', path: '/', secure: true, httpOnly: true, sameSite: 'lax' },
    ];
    const report = auditCookies(cookies);
    expect(report.issues.some((i) => i.code === 'DUPLICATE_NAME')).toBe(false);
  });
});
