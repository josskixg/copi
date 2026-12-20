import { domainMatchesScope, mergeCookieLists } from '../core/cookie-utils';
import { readTabClosedState, writeTabClosedState } from '../core/tab-state';
import type { AdapterCapabilities, CookieItem, CookieMutationInput, DomainSummary, SameSiteMode } from '../types';
import { WebAdapter } from './web-adapter';

interface GmCookieApi {
  list(
    details: Record<string, unknown>,
    callback?: (cookies: Array<Record<string, unknown>>, error?: string) => void,
  ): void | Promise<Array<Record<string, unknown>>>;
  set(details: Record<string, unknown>, callback?: (error?: string) => void): void | Promise<void>;
  delete(details: Record<string, unknown>, callback?: (error?: string) => void): void | Promise<void>;
}

declare const GM_cookie: GmCookieApi | undefined;
declare const GM_getValue: ((key: string, defaultValue?: unknown) => unknown) | undefined;
declare const GM_setValue: ((key: string, value: unknown) => void) | undefined;
declare const GM_getTab: ((callback: (tab: Record<string, unknown>) => void) => void) | undefined;
declare const GM_saveTab: ((tab: Record<string, unknown>) => void) | undefined;

interface GmNamespace {
  getValue?: (key: string, defaultValue?: unknown) => Promise<unknown>;
  setValue?: (key: string, value: unknown) => Promise<void>;
  cookie?: GmCookieApi;
}

function getGm(): {
  cookie: GmCookieApi | null;
  getValue: ((key: string, fallback: unknown) => Promise<unknown>) | null;
  setValue: ((key: string, value: unknown) => Promise<void>) | null;
} {
  const gmObj = (typeof globalThis !== 'undefined' ? (globalThis as Record<string, unknown>).GM : undefined) as
    | GmNamespace
    | undefined;

  const cookieApi =
    (typeof GM_cookie !== 'undefined' ? GM_cookie : null) ??
    (gmObj && gmObj.cookie ? gmObj.cookie : null);

  const getValue =
    gmObj && typeof gmObj.getValue === 'function'
      ? (k: string, fb: unknown) => gmObj.getValue!(k, fb)
      : typeof GM_getValue === 'function'
        ? async (k: string, fb: unknown) => GM_getValue(k, fb)
        : null;

  const setValue =
    gmObj && typeof gmObj.setValue === 'function'
      ? (k: string, v: unknown) => gmObj.setValue!(k, v)
      : typeof GM_setValue === 'function'
        ? async (k: string, v: unknown) => GM_setValue(k, v)
        : null;

  return { cookie: cookieApi, getValue, setValue };
}

function mapSameSite(val: unknown): SameSiteMode {
  if (typeof val !== 'string') return 'unspecified';
  const low = val.toLowerCase();
  if (low === 'strict') return 'strict';
  if (low === 'lax') return 'lax';
  if (low === 'none' || low === 'no_restriction') return 'no_restriction';
  return 'unspecified';
}

function mapGmCookie(c: Record<string, unknown>): CookieItem {
  const pk = c.partitionKey as { topLevelSite?: string } | undefined;
  return {
    name: String(c.name ?? ''),
    value: String(c.value ?? ''),
    domain: String(c.domain ?? location.hostname),
    path: String(c.path ?? '/'),
    secure: Boolean(c.secure),
    httpOnly: Boolean(c.httpOnly),
    sameSite: mapSameSite(c.sameSite),
    expirationDate: typeof c.expirationDate === 'number' ? c.expirationDate : undefined,
    hostOnly: Boolean(c.hostOnly),
    session: Boolean(c.session),
    storeId: c.storeId ? String(c.storeId) : undefined,
    partitionKey: pk?.topLevelSite,
  };
}

function callGmList(api: GmCookieApi, details: Record<string, unknown>): Promise<CookieItem[]> {
  return new Promise<CookieItem[]>((resolve) => {
    let settled = false;
    const finish = (items: CookieItem[]) => {
      if (settled) return;
      settled = true;
      resolve(items);
    };
    const timer = setTimeout(() => finish([]), 1800);
    try {
      const maybePromise = api.list(details, (cookies, err) => {
        clearTimeout(timer);
        finish(err || !Array.isArray(cookies) ? [] : cookies.map(mapGmCookie));
      });
      if (maybePromise && typeof (maybePromise as Promise<unknown>).then === 'function') {
        (maybePromise as Promise<Array<Record<string, unknown>>>)
          .then((cookies) => {
            clearTimeout(timer);
            finish(Array.isArray(cookies) ? cookies.map(mapGmCookie) : []);
          })
          .catch(() => {
            clearTimeout(timer);
            finish([]);
          });
      }
    } catch {
      clearTimeout(timer);
      finish([]);
    }
  });
}

export class UserscriptAdapter extends WebAdapter {
  override readonly capabilities: AdapterCapabilities;

  constructor() {
    super();
    const gm = getGm();
    const hasGmCookie = Boolean(gm.cookie && typeof gm.cookie.list === 'function');
    const hasGmKv = Boolean(gm.getValue && gm.setValue);

    this.capabilities = {
      runtime: 'userscript',
      canCrossOriginCookies: hasGmCookie,
      canReadHttpOnly: hasGmCookie,
      canCrossTabStorage: false,
      canPersistentVault: hasGmKv,
      canHookPage: true,
      label: hasGmCookie ? 'Userscript (GM_cookie)' : 'Userscript / Via',
    };
  }

  override async listDomains(): Promise<DomainSummary[]> {
    const gm = getGm();
    if (!gm.cookie) return super.listDomains();
    const cookies = await this.getCookies('*');
    const map = new Map<string, DomainSummary>();
    for (const c of cookies) {
      const dom = c.domain.replace(/^\./, '') || 'unknown';
      const entry = map.get(dom) ?? { domain: dom, count: 0, httpOnlyCount: 0 };
      entry.count++;
      if (c.httpOnly) entry.httpOnlyCount++;
      map.set(dom, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.count - a.count);
  }

  override async getCookies(domainFilter?: string): Promise<CookieItem[]> {
    const webFallback = await super.getCookies();
    const gm = getGm();
    if (!gm.cookie) return webFallback;

    const queryAll = await callGmList(gm.cookie, {});
    const queryUrl = await callGmList(gm.cookie, { url: location.href });
    const queryPartition = await callGmList(gm.cookie, { partitionKey: {} });
    const combinedGm = mergeCookieLists(mergeCookieLists(queryAll, queryUrl), queryPartition);
    const merged = mergeCookieLists(combinedGm, webFallback);
    if (!domainFilter || domainFilter === '*') return merged;
    return merged.filter((c) => domainMatchesScope(c.domain, domainFilter, true));
  }

  override async setCookie(input: CookieMutationInput): Promise<void> {
    const gm = getGm();
    if (!gm.cookie) return super.setCookie(input);
    const domain = input.domain || location.hostname;
    const protocol = input.secure ? 'https' : location.protocol.replace(':', '') || 'https';
    const url = input.url || `${protocol}://${domain.replace(/^\./, '')}${input.path || '/'}`;
    const details = {
      url,
      name: input.name,
      value: input.value,
      domain: input.domain,
      path: input.path || '/',
      secure: Boolean(input.secure),
      httpOnly: Boolean(input.httpOnly),
      sameSite: input.sameSite && input.sameSite !== 'unspecified' ? input.sameSite : undefined,
      expirationDate: input.expirationDate,
      ...(input.partitionKey ? { partitionKey: { topLevelSite: input.partitionKey } } : {}),
    };

    return new Promise<void>((resolve, reject) => {
      try {
        const res = gm.cookie!.set(details, (err) => {
          if (err) reject(new Error(String(err)));
          else resolve();
        });
        if (res && typeof (res as Promise<unknown>).then === 'function') {
          (res as Promise<void>).then(() => resolve()).catch((e) => reject(e));
        }
      } catch (err) {
        reject(err instanceof Error ? err : new Error(String(err)));
      }
    });
  }

  override async deleteCookie(cookie: Pick<CookieItem, 'name' | 'domain' | 'path' | 'secure'>): Promise<void> {
    const gm = getGm();
    if (!gm.cookie) return super.deleteCookie(cookie);
    const cleanDomain = (cookie.domain || location.hostname).replace(/^\./, '');
    const url = `${cookie.secure ? 'https' : 'http'}://${cleanDomain}${cookie.path || '/'}`;
    return new Promise<void>((resolve) => {
      gm.cookie!.delete({ url, name: cookie.name }, () => resolve());
    });
  }

  protected override async readKv<T>(key: string, fallback: T): Promise<T> {
    const gm = getGm();
    if (gm.getValue) {
      try {
        const val = await gm.getValue(key, null);
        if (val === null || val === undefined) return fallback;
        if (typeof val === 'string') return JSON.parse(val) as T;
        return val as T;
      } catch {
        return fallback;
      }
    }
    return super.readKv(key, fallback);
  }

  protected override async writeKv(key: string, value: unknown): Promise<void> {
    const gm = getGm();
    if (gm.setValue) {
      try {
        await gm.setValue(key, JSON.stringify(value));
        return;
      } catch {
        // Fallback to localStorage
      }
    }
    return super.writeKv(key, value);
  }

  async getTabClosed(): Promise<boolean> {
    if (typeof GM_getTab === 'function') {
      const gmClosed = await new Promise<boolean>((resolve) => {
        try {
          GM_getTab((tab) => resolve(Boolean(tab && tab.copiClosed)));
        } catch {
          resolve(false);
        }
      });
      if (gmClosed) return true;
    }
    return readTabClosedState();
  }

  async setTabClosed(closed: boolean): Promise<void> {
    writeTabClosedState(closed);
    if (typeof GM_getTab === 'function' && typeof GM_saveTab === 'function') {
      try {
        GM_getTab((tab) => {
          const next = tab && typeof tab === 'object' ? { ...tab } : {};
          if (closed) next.copiClosed = true;
          else delete next.copiClosed;
          GM_saveTab(next);
        });
      } catch {
        // ignore GM tab errors
      }
    }
  }
}
