import type { CookieItem, DiffEntry, SessionDiffReport } from '../types';

export interface SessionSnapshotInput {
  cookies: CookieItem[];
  localStorage: Record<string, string>;
  sessionStorage: Record<string, string>;
}

function diffMaps(before: Map<string, string>, after: Map<string, string>): DiffEntry[] {
  const keys = new Set<string>([...before.keys(), ...after.keys()]);
  const out: DiffEntry[] = [];
  for (const key of Array.from(keys).sort()) {
    const hasBefore = before.has(key);
    const hasAfter = after.has(key);
    const bVal = before.get(key) ?? null;
    const aVal = after.get(key) ?? null;
    if (!hasBefore && hasAfter) {
      out.push({ key, status: 'added', before: null, after: aVal });
    } else if (hasBefore && !hasAfter) {
      out.push({ key, status: 'removed', before: bVal, after: null });
    } else if (bVal !== aVal) {
      out.push({ key, status: 'changed', before: bVal, after: aVal });
    }
  }
  return out;
}

function cookiesToMap(cookies: CookieItem[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const c of cookies) {
    m.set(`${c.name} (${c.domain}${c.path || '/'})`, c.value);
  }
  return m;
}

export function diffSessions(base: SessionSnapshotInput, target: SessionSnapshotInput): SessionDiffReport {
  const cookies = diffMaps(cookiesToMap(base.cookies), cookiesToMap(target.cookies));
  const localStorage = diffMaps(
    new Map(Object.entries(base.localStorage)),
    new Map(Object.entries(target.localStorage)),
  );
  const sessionStorage = diffMaps(
    new Map(Object.entries(base.sessionStorage)),
    new Map(Object.entries(target.sessionStorage)),
  );

  return {
    cookies,
    localStorage,
    sessionStorage,
    totalChanges: cookies.length + localStorage.length + sessionStorage.length,
  };
}
