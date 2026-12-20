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
  RawWebRequestEntry,
  SessionProfile,
  SnippetItem,
  StorageEntry,
  TabTarget,
  UpdateCheckResult,
} from '../types';
import { type CopiAdapter, DEFAULT_COPI_SETTINGS, type RuntimeContextInfo } from './types';
import { WebAdapter } from './web-adapter';

export interface BgRpcResponse<T = unknown> {
  ok: boolean;
  data?: T;
  error?: string;
}

async function sendBg<T>(type: string, payload?: Record<string, unknown>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    try {
      chrome.runtime.sendMessage({ type, payload }, (res: BgRpcResponse<T> | undefined) => {
        const lastErr = chrome.runtime.lastError;
        if (lastErr) {
          reject(new Error(lastErr.message || 'Extension background error'));
          return;
        }
        if (!res || !res.ok) {
          reject(new Error(res?.error || `Background RPC failed: ${type}`));
          return;
        }
        resolve(res.data as T);
      });
    } catch (err) {
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });
}

export class ExtensionBridgeAdapter implements CopiAdapter {
  private readonly isPageOverlay: boolean;
  private readonly localWeb = new WebAdapter();

  readonly capabilities: AdapterCapabilities;

  constructor(isPageOverlay: boolean) {
    this.isPageOverlay = isPageOverlay;
    this.capabilities = {
      runtime: 'extension',
      canCrossOriginCookies: true,
      canReadHttpOnly: true,
      canCrossTabStorage: true,
      canPersistentVault: true,
      canHookPage: isPageOverlay,
      label: isPageOverlay ? 'Extension God Mode (Overlay)' : 'Extension God Mode',
    };
  }

  async getCurrentContext(tabId?: number): Promise<RuntimeContextInfo> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.getCurrentContext();
    }
    return sendBg<RuntimeContextInfo>('COPI_GET_CONTEXT', { tabId });
  }

  async listDomains(): Promise<DomainSummary[]> {
    return sendBg<DomainSummary[]>('COPI_LIST_DOMAINS');
  }

  async listTabs(): Promise<TabTarget[]> {
    return sendBg<TabTarget[]>('COPI_LIST_TABS');
  }

  async getCookies(domainFilter?: string): Promise<CookieItem[]> {
    return sendBg<CookieItem[]>('COPI_GET_COOKIES', { domainFilter });
  }

  async setCookie(input: CookieMutationInput): Promise<void> {
    await sendBg('COPI_SET_COOKIE', { input });
  }

  async deleteCookie(cookie: Pick<CookieItem, 'name' | 'domain' | 'path' | 'secure' | 'storeId'>): Promise<void> {
    await sendBg('COPI_DELETE_COOKIE', { cookie });
  }

  async clearCookies(domainFilter?: string): Promise<number> {
    return sendBg<number>('COPI_CLEAR_COOKIES', { domainFilter });
  }

  async getStorage(area: 'localStorage' | 'sessionStorage', tabId?: number): Promise<StorageEntry[]> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.getStorage(area);
    }
    return sendBg<StorageEntry[]>('COPI_TAB_RPC', { tabId, action: 'GET_STORAGE', area });
  }

  async setStorageItem(
    area: 'localStorage' | 'sessionStorage',
    key: string,
    value: string,
    tabId?: number,
  ): Promise<void> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.setStorageItem(area, key, value);
    }
    await sendBg('COPI_TAB_RPC', { tabId, action: 'SET_STORAGE', area, key, value });
  }

  async removeStorageItem(
    area: 'localStorage' | 'sessionStorage',
    key: string,
    tabId?: number,
  ): Promise<void> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.removeStorageItem(area, key);
    }
    await sendBg('COPI_TAB_RPC', { tabId, action: 'REMOVE_STORAGE', area, key });
  }

  async clearStorage(area: 'localStorage' | 'sessionStorage', tabId?: number): Promise<void> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.clearStorage(area);
    }
    await sendBg('COPI_TAB_RPC', { tabId, action: 'CLEAR_STORAGE', area });
  }

  async listIndexedDbs(tabId?: number): Promise<IndexedDbInfo[]> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.listIndexedDbs();
    }
    return sendBg<IndexedDbInfo[]>('COPI_TAB_RPC', { tabId, action: 'LIST_IDB' });
  }

  async readIndexedDbRecords(dbName: string, storeName: string, tabId?: number): Promise<IndexedDbRecord[]> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.readIndexedDbRecords(dbName, storeName);
    }
    return sendBg<IndexedDbRecord[]>('COPI_TAB_RPC', { tabId, action: 'READ_IDB', dbName, storeName });
  }

  async putIndexedDbRecord(
    dbName: string,
    storeName: string,
    value: unknown,
    key?: IDBValidKey,
    tabId?: number,
  ): Promise<void> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.putIndexedDbRecord(dbName, storeName, value, key);
    }
    await sendBg('COPI_TAB_RPC', { tabId, action: 'PUT_IDB', dbName, storeName, value, key });
  }

  async deleteIndexedDbRecord(
    dbName: string,
    storeName: string,
    key: IDBValidKey,
    tabId?: number,
  ): Promise<void> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.deleteIndexedDbRecord(dbName, storeName, key);
    }
    await sendBg('COPI_TAB_RPC', { tabId, action: 'DELETE_IDB_RECORD', dbName, storeName, key });
  }

  async deleteIndexedDbDatabase(dbName: string, tabId?: number): Promise<void> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.deleteIndexedDbDatabase(dbName);
    }
    await sendBg('COPI_TAB_RPC', { tabId, action: 'DELETE_IDB', dbName });
  }

  async listCacheBuckets(tabId?: number): Promise<CacheBucketInfo[]> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.listCacheBuckets();
    }
    return sendBg<CacheBucketInfo[]>('COPI_TAB_RPC', { tabId, action: 'LIST_CACHE' });
  }

  async deleteCacheEntry(cacheName: string, url: string, tabId?: number): Promise<void> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.deleteCacheEntry(cacheName, url);
    }
    await sendBg('COPI_TAB_RPC', { tabId, action: 'DELETE_CACHE_ENTRY', cacheName, url });
  }

  async deleteCacheBucket(cacheName: string, tabId?: number): Promise<void> {
    if (this.isPageOverlay && tabId === undefined) {
      return this.localWeb.deleteCacheBucket(cacheName);
    }
    await sendBg('COPI_TAB_RPC', { tabId, action: 'DELETE_CACHE_BUCKET', cacheName });
  }

  async listProfiles(): Promise<SessionProfile[]> {
    return sendBg<SessionProfile[]>('COPI_LIST_PROFILES');
  }

  async saveProfile(profile: SessionProfile): Promise<void> {
    await sendBg('COPI_SAVE_PROFILE', { profile });
  }

  async deleteProfile(id: string): Promise<void> {
    await sendBg('COPI_DELETE_PROFILE', { id });
  }

  async getFreezeRules(): Promise<FreezeRule[]> {
    const rules = await sendBg<FreezeRule[]>('COPI_GET_FREEZE_RULES');
    if (this.isPageOverlay) {
      sharedWatcher.setRules(rules);
    }
    return rules;
  }

  async saveFreezeRules(rules: FreezeRule[]): Promise<void> {
    if (this.isPageOverlay) {
      sharedWatcher.setRules(rules);
    }
    await sendBg('COPI_SAVE_FREEZE_RULES', { rules });
  }

  async getSettings(): Promise<CopiSettings> {
    try {
      const s = await sendBg<Partial<CopiSettings>>('COPI_GET_SETTINGS');
      return { ...DEFAULT_COPI_SETTINGS, ...s };
    } catch {
      return { ...DEFAULT_COPI_SETTINGS };
    }
  }

  async saveSettings(settings: CopiSettings): Promise<void> {
    await sendBg('COPI_SAVE_SETTINGS', { settings });
  }

  async listSnippets(): Promise<SnippetItem[]> {
    return sendBg<SnippetItem[]>('COPI_LIST_SNIPPETS');
  }

  async saveSnippets(snippets: SnippetItem[]): Promise<void> {
    await sendBg('COPI_SAVE_SNIPPETS', { snippets });
  }

  async clearUnprotectedCookies(protectedDomains: string[]): Promise<number> {
    return sendBg<number>('COPI_CLEAR_UNPROTECTED', { protectedDomains });
  }

  async openDashboard(): Promise<void> {
    await sendBg('COPI_OPEN_DASHBOARD');
  }

  async togglePageOverlay(): Promise<void> {
    await sendBg('COPI_TOGGLE_ACTIVE_OVERLAY');
  }

  async getWebRequests(tabId?: number): Promise<{ entries: RawWebRequestEntry[]; paused: boolean }> {
    return sendBg<{ entries: RawWebRequestEntry[]; paused: boolean }>('COPI_GET_WEBREQUESTS', { tabId });
  }

  async clearWebRequests(tabId?: number): Promise<void> {
    await sendBg('COPI_CLEAR_WEBREQUESTS', { tabId });
  }

  async setWebRequestPaused(paused: boolean): Promise<boolean> {
    return sendBg<boolean>('COPI_SET_WEBREQUEST_PAUSED', { paused });
  }

  async checkForUpdate(force = false): Promise<UpdateCheckResult> {
    return sendBg<UpdateCheckResult>('COPI_CHECK_UPDATE', { force });
  }

  async getTabClosed(): Promise<boolean> {
    if (!this.isPageOverlay) return false;
    return sendBg<boolean>('COPI_GET_TAB_CLOSED').catch(() => false);
  }

  async setTabClosed(closed: boolean): Promise<void> {
    if (!this.isPageOverlay) return;
    await sendBg('COPI_SET_TAB_CLOSED', { closed }).catch(() => {});
  }
}
