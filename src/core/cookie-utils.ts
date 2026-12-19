import type { CookieItem } from '../types';

const MULTI_PART_TLDS = new Set([
  'co.uk', 'org.uk', 'gov.uk', 'ac.uk',
  'co.id', 'or.id', 'ac.id', 'go.id', 'web.id', 'my.id', 'sch.id', 'net.id',
  'com.au', 'net.au', 'org.au',
  'co.jp', 'ne.jp', 'or.jp',
  'co.kr', 'co.in', 'com.br', 'com.sg', 'com.my', 'com.tr', 'com.mx',
]);

export function stripLeadingDot(domain: string): string {
  return domain.trim().replace(/^\.+/, '').toLowerCase();
}

export function getRegistrableDomain(hostname: string): string {
  const clean = stripLeadingDot(hostname);
  if (!clean || clean === '*' || clean === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(clean) || clean.includes(':')) {
    return clean;
  }
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  const lastTwo = parts.slice(-2).join('.');
  if (MULTI_PART_TLDS.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

export function domainMatchesScope(cookieDomain: string, targetDomain: string, includeSubdomains: boolean): boolean {
  const target = stripLeadingDot(targetDomain);
  if (!target || target === '*') return true;
  const cookieDom = stripLeadingDot(cookieDomain);
  if (!cookieDom) return false;
  if (!includeSubdomains) {
    return cookieDom === target || target.endsWith(`.${cookieDom}`);
  }
  const root = getRegistrableDomain(target);
  return cookieDom === root || cookieDom.endsWith(`.${root}`);
}

export function cookieDedupKey(c: CookieItem): string {
  return `${stripLeadingDot(c.domain)}|${c.path || '/'}|${c.name}|${c.storeId ?? ''}|${c.partitionKey ?? ''}`;
}

export function mergeCookieLists(primary: CookieItem[], secondary: CookieItem[]): CookieItem[] {
  const map = new Map<string, CookieItem>();
  for (const c of primary) {
    if (!c.name) continue;
    map.set(cookieDedupKey(c), c);
  }
  for (const c of secondary) {
    if (!c.name) continue;
    const key = cookieDedupKey(c);
    const prev = map.get(key);
    if (!prev) {
      map.set(key, c);
      continue;
    }
    // Prefer richer metadata (HttpOnly/expiry/sameSite/partitionKey) without dropping values
    const merged: CookieItem = {
      ...c,
      ...prev,
      value: prev.value !== '' ? prev.value : c.value,
      httpOnly: Boolean(prev.httpOnly || c.httpOnly),
      secure: Boolean(prev.secure || c.secure),
      sameSite: prev.sameSite && prev.sameSite !== 'unspecified' ? prev.sameSite : c.sameSite,
      expirationDate: prev.expirationDate ?? c.expirationDate,
      partitionKey: prev.partitionKey ?? c.partitionKey,
      storeId: prev.storeId ?? c.storeId,
    };
    map.set(key, merged);
  }
  return Array.from(map.values());
}

export function isAuthCookieName(name: string): boolean {
  return /^(session|sess|sid|auth|token|jwt|access|refresh|csrf|xsrf|ds_user_id|sessionid|c_user|xs|datr|ig_did|mid|rur|shbid|connect\.sid|phpsessid|laravel_session)/i.test(
    name.trim(),
  );
}
