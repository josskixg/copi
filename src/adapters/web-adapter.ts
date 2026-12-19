import { mergeCookieLists } from '../core/cookie-utils';
import {
  deleteCacheBucket,
  deleteCacheEntry,
  deleteIndexedDbDatabase,
  deleteIndexedDbRecord,
  listCacheBuckets,
  listIndexedDbs,
  putIndexedDbRecord,
  readIndexedDbRecords,
} from '../core/indexeddb-cache';
import { DEFAULT_SNIPPETS } from '../core/page-utils';
import { sharedWatcher } from '../core/watcher';
import type {
  AdapterCapabilities,
  CacheBucketInfo,
  CookieItem,
  CookieMutationInput,
  CopiSettings,
  DomainSummary,
  FreezeRule,
  IndexedDbInfo,
  IndexedDbRecord,
  SameSiteMode,
  SessionProfile,
  SnippetItem,
  StorageEntry,
  TabTarget,
} from '../types';
import { type CopiAdapter, DEFAULT_COPI_SETTINGS, type RuntimeContextInfo } from './types';

const PROFILES_KEY = '__copi_profiles_v1__';
const SETTINGS_KEY = '__copi_settings_v1__';
const SNIPPETS_KEY = '__copi_snippets_v1__';

interface CookieStoreLike {
  getAll(): Promise<
    Array<{
      name: string;
      value: string;
      domain?: string | null;
      path?: string;
      expires?: number | null;
      sameSite?: string;
      secure?: boolean;
      partitioned?: boolean;
    }>
  >;
  set(options: {
    name: string;
    value: string;
    domain?: string;
    path?: string;
    expires?: number;
    sameSite?: 'strict' | 'lax' | 'none';
  }): Promise<void>;
  delete(options: { name: string; domain?: string; path?: string }): Promise<void>;
}

function getCookieStore(): CookieStoreLike | null {
  if (typeof window === 'undefined') return null;
  const cs = (window as unknown as { cookieStore?: CookieStoreLike }).cookieStore;
  return cs && typeof cs.getAll === 'function' ? cs : null;
}

function parseDocumentCookies(): CookieItem[] {
  const host = typeof location !== 'undefined' ? location.hostname : 'localhost';
  const isHttps = typeof location !== 'undefined' && location.protocol === 'https:';
  const raw = typeof document !== 'undefined' ? document.cookie : '';
  if (!raw) return [];
  const items: CookieItem[] = [];
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const value = part.slice(idx + 1).trim();
    if (!name) continue;
    items.push({
      name,
      value,
      domain: host,
      path: '/',
      secure: isHttps,
      httpOnly: false,
      sameSite: 'unspecified',
      hostOnly: true,
      session: true,
    });
  }
  return items;
}

function mapSameSiteToApi(mode?: SameSiteMode): 'strict' | 'lax' | 'none' | undefined {
  if (mode === 'strict') return 'strict';
  if (mode === 'lax') return 'lax';
  if (mode === 'no_restriction') return 'none';
  return undefined;
}

function mapSameSiteFromApi(val?: string): SameSiteMode {
  if (!val) return 'unspecified';
  const low = val.toLowerCase();
  if (low === 'strict') return 'strict';
  if (low === 'lax') return 'lax';
  if (low === 'none') return 'no_restriction';
  return 'unspecified';
}

export class WebAdapter implements CopiAdapter {
  readonly capabilities: AdapterCapabilities = {
    runtime: 'standalone',
    canCrossOriginCookies: false,
    canReadHttpOnly: false,
    canCrossTabStorage: false,
    canPersistentVault: false,
    canHookPage: true,
    label: 'Web / Bookmarklet',
  };

  async getCurrentContext(): Promise<RuntimeContextInfo> {
    if (typeof location === 'undefined') {
      return { origin: 'http://localhost', domain: 'localhost', url: 'http://localhost/' };
    }
    return {
      origin: location.origin,
      domain: location.hostname || 'local-file',
      url: location.href,
    };
  }

  async listDomains(): Promise<DomainSummary[]> {
    const cookies = await this.getCookies();
    const host = typeof location !== 'undefined' ? location.hostname || 'local-file' : 'localhost';
    return [
      {
        domain: host,
        count: cookies.length,
        httpOnlyCount: cookies.filter((c) => c.httpOnly).length,
      },
    ];
  }

  async listTabs(): Promise<TabTarget[]> {
    const ctx = await this.getCurrentContext();
    return [
      {
        id: 0,
        title: typeof document !== 'undefined' ? document.title || ctx.domain : ctx.domain,
        url: ctx.url,
        origin: ctx.origin,
        active: true,
      },
    ];
  }

  async getCookies(): Promise<CookieItem[]> {
    const host = typeof location !== 'undefined' ? location.hostname : 'localhost';
    const docCookies = parseDocumentCookies();
    const cs = getCookieStore();
    if (cs) {
      try {
        const list = await cs.getAll();
        const storeCookies: CookieItem[] = list.map((c) => ({
          name: c.name,
          value: c.value,
          domain: c.domain || host,
          path: c.path || '/',
          secure: Boolean(c.secure),
          httpOnly: false,
          sameSite: mapSameSiteFromApi(c.sameSite),
          expirationDate: typeof c.expires === 'number' ? Math.floor(c.expires / 1000) : undefined,
          hostOnly: !c.domain,
          session: c.expires === null || c.expires === undefined,
        }));
        return mergeCookieLists(storeCookies, docCookies);
      } catch {
        // Fallback to document.cookie
      }
    }
    return docCookies;
  }

  async setCookie(input: CookieMutationInput): Promise<void> {
    const path = input.path || '/';
    const cs = getCookieStore();
    if (cs && typeof location !== 'undefined' && location.protocol === 'https:') {
      try {
        await cs.set({
          name: input.name,
          value: input.value,
          domain: input.domain && input.domain !== location.hostname ? input.domain : undefined,
          path,
          expires: input.expirationDate ? input.expirationDate * 1000 : undefined,
          sameSite: mapSameSiteToApi(input.sameSite),
        });
        return;
      } catch {
        // Fallback to document.cookie
      }
    }

    sharedWatcher.withInternalMutation(() => {
      const segments = [`${input.name}=${input.value}`, `path=${path}`];
      if (input.domain && typeof location !== 'undefined' && input.domain !== location.hostname) {
        segments.push(`domain=${input.domain}`);
      }
      if (input.expirationDate) {
        segments.push(`expires=${new Date(input.expirationDate * 1000).toUTCString()}`);
      }
      if (input.sameSite === 'strict') segments.push('SameSite=Strict');
      else if (input.sameSite === 'lax') segments.push('SameSite=Lax');
      else if (input.sameSite === 'no_restriction') segments.push('SameSite=None');
      if (input.secure || input.sameSite === 'no_restriction') {
        segments.push('Secure');
      }
      document.cookie = segments.join('; ');
    });
  }

  async deleteCookie(cookie: Pick<CookieItem, 'name' | 'domain' | 'path'>): Promise<void> {
    const path = cookie.path || '/';
    const cs = getCookieStore();
    if (cs) {
      try {
        await cs.delete({
          name: cookie.name,
          path,
          domain: cookie.domain && typeof location !== 'undefined' && cookie.domain !== location.hostname
            ? cookie.domain
            : undefined,
        });
      } catch {
        // Also expire via document.cookie
      }
    }

    sharedWatcher.withInternalMutation(() => {
      const expire = 'Thu, 01 Jan 1970 00:00:00 GMT';
      document.cookie = `${cookie.name}=; expires=${expire}; path=${path}`;
      document.cookie = `${cookie.name}=; expires=${expire}; path=/`;
      if (cookie.domain) {
        document.cookie = `${cookie.name}=; expires=${expire}; path=${path}; domain=${cookie.domain}`;
        const stripped = cookie.domain.replace(/^\./, '');
        document.cookie = `${cookie.name}=; expires=${expire}; path=${path}; domain=.${stripped}`;
      }
    });
  }

  async clearCookies(): Promise<number> {
    const all = await this.getCookies();
    for (const c of all) {
      await this.deleteCookie(c);
    }
    return all.length;
  }

  private getStorageArea(area: 'localStorage' | 'sessionStorage'): Storage | null {
    try {
      return area === 'localStorage' ? window.localStorage : window.sessionStorage;
    } catch {
      return null;
    }
  }

  async getStorage(area: 'localStorage' | 'sessionStorage'): Promise<StorageEntry[]> {
    const store = this.getStorageArea(area);
    if (!store) return [];
    const entries: StorageEntry[] = [];
    for (let i = 0; i < store.length; i++) {
      const key = store.key(i);
      if (!key || key.startsWith('__copi_') || key === 'copi_theme') continue;
      const value = store.getItem(key) ?? '';
      entries.push({ key, value, size: key.length + value.length });
    }
    return entries.sort((a, b) => a.key.localeCompare(b.key));
  }

  async setStorageItem(area: 'localStorage' | 'sessionStorage', key: string, value: string): Promise<void> {
    const store = this.getStorageArea(area);
    if (!store) throw new Error(`${area} tidak tersedia di halaman ini.`);
    sharedWatcher.withInternalMutation(() => {
      store.setItem(key, value);
    });
  }

  async removeStorageItem(area: 'localStorage' | 'sessionStorage', key: string): Promise<void> {
    const store = this.getStorageArea(area);
    if (!store) return;
    sharedWatcher.withInternalMutation(() => {
      store.removeItem(key);
    });
  }

  async clearStorage(area: 'localStorage' | 'sessionStorage'): Promise<void> {
    const store = this.getStorageArea(area);
    if (!store) return;
    sharedWatcher.withInternalMutation(() => {
      const keysToRemove: string[] = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && !k.startsWith('__copi_') && k !== 'copi_theme') keysToRemove.push(k);
      }
      for (const k of keysToRemove) {
        store.removeItem(k);
      }
    });
  }

  async listIndexedDbs(): Promise<IndexedDbInfo[]> {
    return listIndexedDbs();
  }

  async readIndexedDbRecords(dbName: string, storeName: string): Promise<IndexedDbRecord[]> {
    return readIndexedDbRecords(dbName, storeName);
  }

  async putIndexedDbRecord(dbName: string, storeName: string, value: unknown, key?: IDBValidKey): Promise<void> {
    return putIndexedDbRecord(dbName, storeName, value, key);
  }

  async deleteIndexedDbRecord(dbName: string, storeName: string, key: IDBValidKey): Promise<void> {
    return deleteIndexedDbRecord(dbName, storeName, key);
  }

  async deleteIndexedDbDatabase(dbName: string): Promise<void> {
    return deleteIndexedDbDatabase(dbName);
  }

  async listCacheBuckets(): Promise<CacheBucketInfo[]> {
    return listCacheBuckets();
  }

  async deleteCacheEntry(cacheName: string, url: string): Promise<void> {
    await deleteCacheEntry(cacheName, url);
  }

  async deleteCacheBucket(cacheName: string): Promise<void> {
    await deleteCacheBucket(cacheName);
  }

  protected async readKv<T>(key: string, fallback: T): Promise<T> {
    try {
      const raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  protected async writeKv(key: string, value: unknown): Promise<void> {
    sharedWatcher.withInternalMutation(() => {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // Ignore storage quota errors
      }
    });
  }

  async listProfiles(): Promise<SessionProfile[]> {
    const list = await this.readKv<SessionProfile[]>(PROFILES_KEY, []);
    return Array.isArray(list) ? list : [];
  }

  async saveProfile(profile: SessionProfile): Promise<void> {
    const list = await this.listProfiles();
    const idx = list.findIndex((p) => p.id === profile.id);
    if (idx >= 0) list[idx] = profile;
    else list.unshift(profile);
    await this.writeKv(PROFILES_KEY, list);
  }

  async deleteProfile(id: string): Promise<void> {
    const list = (await this.listProfiles()).filter((p) => p.id !== id);
    await this.writeKv(PROFILES_KEY, list);
  }

  async getFreezeRules(): Promise<FreezeRule[]> {
    return sharedWatcher.getRules();
  }

  async saveFreezeRules(rules: FreezeRule[]): Promise<void> {
    sharedWatcher.setRules(rules);
  }

  async getSettings(): Promise<CopiSettings> {
    const saved = await this.readKv<Partial<CopiSettings>>(SETTINGS_KEY, {});
    return { ...DEFAULT_COPI_SETTINGS, ...saved };
  }

  async saveSettings(settings: CopiSettings): Promise<void> {
    await this.writeKv(SETTINGS_KEY, settings);
  }

  async listSnippets(): Promise<SnippetItem[]> {
    const list = await this.readKv<SnippetItem[]>(SNIPPETS_KEY, []);
    return Array.isArray(list) && list.length > 0 ? list : [...DEFAULT_SNIPPETS];
  }

  async saveSnippets(snippets: SnippetItem[]): Promise<void> {
    await this.writeKv(SNIPPETS_KEY, snippets);
  }
}
