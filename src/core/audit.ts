import type { CookieAuditIssue, CookieAuditReport, CookieItem } from '../types';
import { decodeJwt } from './decoders';

const AUTH_LIKE_NAME = /(session|sess|sid|auth|token|jwt|access|refresh|login|csrf|xsrf|credential)/i;
const HEADER_WARN_BYTES = 3500;
const HEADER_CRITICAL_BYTES = 4096;

export function estimateCookieHeaderBytes(cookies: CookieItem[]): number {
  if (!cookies.length) return 0;
  const header = cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  return new TextEncoder().encode(header).byteLength;
}

export function auditCookies(cookies: CookieItem[], nowMs = Date.now()): CookieAuditReport {
  const issues: CookieAuditIssue[] = [];
  const headerBytes = estimateCookieHeaderBytes(cookies);
  const httpOnlyCount = cookies.filter((c) => c.httpOnly).length;
  const secureCount = cookies.filter((c) => c.secure).length;

  // 1. Cookie header size check
  if (headerBytes > HEADER_CRITICAL_BYTES) {
    issues.push({
      id: 'header-critical',
      severity: 'critical',
      code: 'HEADER_OVER_4KB',
      title: `Cookie header exceeds 4 KB (${headerBytes} B)`,
      detail: 'Many proxies/servers reject or truncate Cookie headers over 4096 bytes. Remove stale cookies.',
    });
  } else if (headerBytes > HEADER_WARN_BYTES) {
    issues.push({
      id: 'header-warn',
      severity: 'warn',
      code: 'HEADER_NEAR_4KB',
      title: `Cookie header approaching 4 KB (${headerBytes} B)`,
      detail: 'Close to common 4096-byte server/browser limits.',
    });
  }

  // 2. Duplicate cookie names within the same domain across paths
  const byDomainName = new Map<string, CookieItem[]>();
  for (const c of cookies) {
    const scopeKey = `${c.domain.replace(/^\./, '').toLowerCase()}|${c.name}`;
    const arr = byDomainName.get(scopeKey) ?? [];
    arr.push(c);
    byDomainName.set(scopeKey, arr);
  }
  for (const list of byDomainName.values()) {
    if (list.length > 1) {
      const name = list[0].name;
      issues.push({
        id: `dup-${list[0].domain}-${name}`,
        severity: 'warn',
        code: 'DUPLICATE_NAME',
        cookieName: name,
        domain: list[0].domain,
        title: `Duplicate cookie "${name}" (${list.length} scopes)`,
        detail: `Defined on: ${list.map((c) => `${c.domain}${c.path}`).join(', ')}.`,
      });
    }
  }

  // 3. Per-cookie checks
  for (const c of cookies) {
    const key = `${c.domain}|${c.path}|${c.name}`;
    const isAuthLike = AUTH_LIKE_NAME.test(c.name);
    const jwt = decodeJwt(c.value, nowMs);

    if (c.sameSite === 'no_restriction' && !c.secure) {
      issues.push({
        id: `ss-none-${key}`,
        severity: 'critical',
        code: 'SAMESITE_NONE_INSECURE',
        cookieName: c.name,
        domain: c.domain,
        title: `"${c.name}" has SameSite=None without Secure`,
        detail: 'Modern browsers reject SameSite=None cookies unless Secure is enabled.',
      });
    }

    if (isAuthLike && !c.httpOnly) {
      issues.push({
        id: `no-httponly-${key}`,
        severity: 'warn',
        code: 'AUTH_MISSING_HTTPONLY',
        cookieName: c.name,
        domain: c.domain,
        title: `Auth-like cookie "${c.name}" lacks HttpOnly`,
        detail: 'Readable by JavaScript (higher XSS session hijacking risk).',
      });
    }

    if (isAuthLike && !c.secure) {
      issues.push({
        id: `no-secure-${key}`,
        severity: 'warn',
        code: 'AUTH_MISSING_SECURE',
        cookieName: c.name,
        domain: c.domain,
        title: `Auth-like cookie "${c.name}" lacks Secure`,
        detail: 'May be transmitted over plain HTTP connections.',
      });
    }

    if (isAuthLike && (!c.sameSite || c.sameSite === 'unspecified')) {
      issues.push({
        id: `no-samesite-${key}`,
        severity: 'info',
        code: 'MISSING_SAMESITE',
        cookieName: c.name,
        domain: c.domain,
        title: `"${c.name}" has no explicit SameSite`,
        detail: 'Defaults to Lax in Chromium; set Strict or Lax explicitly for CSRF clarity.',
      });
    }

    if (c.value.length > 2048) {
      issues.push({
        id: `large-${key}`,
        severity: 'info',
        code: 'LARGE_VALUE',
        cookieName: c.name,
        domain: c.domain,
        title: `"${c.name}" is large (${c.value.length} chars)`,
        detail: 'Oversized cookies inflate every matching HTTP request.',
      });
    }

    if (jwt) {
      const alg = String(jwt.header.alg ?? '').toLowerCase();
      if (alg === 'none') {
        issues.push({
          id: `jwt-none-${key}`,
          severity: 'critical',
          code: 'JWT_ALG_NONE',
          cookieName: c.name,
          domain: c.domain,
          title: `JWT "${c.name}" uses alg: "none"`,
          detail: 'Unsigned JWT token — critical security flaw if accepted by server.',
        });
      }
      if (jwt.isExpired) {
        issues.push({
          id: `jwt-exp-${key}`,
          severity: 'warn',
          code: 'JWT_EXPIRED',
          cookieName: c.name,
          domain: c.domain,
          title: `JWT "${c.name}" is expired`,
          detail: jwt.expiresInText ?? 'Token expiry timestamp has passed.',
        });
      } else if (jwt.expiresAt && jwt.expiresAt - nowMs / 1000 < 3600) {
        issues.push({
          id: `jwt-soon-${key}`,
          severity: 'info',
          code: 'JWT_EXPIRING_SOON',
          cookieName: c.name,
          domain: c.domain,
          title: `JWT "${c.name}" expires soon`,
          detail: jwt.expiresInText ?? 'Less than 1 hour left.',
        });
      }
    }
  }

  let penalty = 0;
  for (const issue of issues) {
    if (issue.severity === 'critical') penalty += 18;
    else if (issue.severity === 'warn') penalty += 7;
    else penalty += 2;
  }

  const severityOrder = { critical: 0, warn: 1, info: 2 };
  issues.sort((a, b) => severityOrder[a.severity] - severityOrder[b.severity]);

  return {
    score: Math.max(0, Math.min(100, 100 - penalty)),
    totalCookies: cookies.length,
    httpOnlyCount,
    secureCount,
    headerBytes,
    issues,
  };
}
