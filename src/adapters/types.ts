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

export interface RuntimeContextInfo {
  origin: string;
  domain: string;
  url: string;
}

export const DEFAULT_COPI_SETTINGS: CopiSettings = {
  theme: 'dark',
  locale: 'en',
  autoAttachDomains: [],
  protectedDomains: [],
  watcherEnabled: true,
  networkEnabled: true,
  consoleEnabled: true,
};

export interface CopiAdapter {
  readonly capabilities: AdapterCapabilities;

  getCurrentContext(tabId?: number): Promise<RuntimeContextInfo>;
  listDomains(): Promise<DomainSummary[]>;
  listTabs(): Promise<TabTarget[]>;

  getCookies(domainFilter?: string): Promise<CookieItem[]>;
  setCookie(input: CookieMutationInput): Promise<void>;
  deleteCookie(cookie: Pick<CookieItem, 'name' | 'domain' | 'path' | 'secure' | 'storeId'>): Promise<void>;
  clearCookies(domainFilter?: string): Promise<number>;

  getStorage(area: 'localStorage' | 'sessionStorage', tabId?: number): Promise<StorageEntry[]>;
  setStorageItem(area: 'localStorage' | 'sessionStorage', key: string, value: string, tabId?: number): Promise<void>;
  removeStorageItem(area: 'localStorage' | 'sessionStorage', key: string, tabId?: number): Promise<void>;
  clearStorage(area: 'localStorage' | 'sessionStorage', tabId?: number): Promise<void>;

  listIndexedDbs(tabId?: number): Promise<IndexedDbInfo[]>;
  readIndexedDbRecords(dbName: string, storeName: string, tabId?: number): Promise<IndexedDbRecord[]>;
  putIndexedDbRecord(dbName: string, storeName: string, value: unknown, key?: IDBValidKey, tabId?: number): Promise<void>;
  deleteIndexedDbRecord(dbName: string, storeName: string, key: IDBValidKey, tabId?: number): Promise<void>;
  deleteIndexedDbDatabase(dbName: string, tabId?: number): Promise<void>;

  listCacheBuckets(tabId?: number): Promise<CacheBucketInfo[]>;
  deleteCacheEntry(cacheName: string, url: string, tabId?: number): Promise<void>;
  deleteCacheBucket(cacheName: string, tabId?: number): Promise<void>;

  listProfiles(): Promise<SessionProfile[]>;
  saveProfile(profile: SessionProfile): Promise<void>;
  deleteProfile(id: string): Promise<void>;

  getFreezeRules(): Promise<FreezeRule[]>;
  saveFreezeRules(rules: FreezeRule[]): Promise<void>;

  getSettings(): Promise<CopiSettings>;
  saveSettings(settings: CopiSettings): Promise<void>;

  listSnippets(): Promise<SnippetItem[]>;
  saveSnippets(snippets: SnippetItem[]): Promise<void>;

  clearUnprotectedCookies?(protectedDomains: string[]): Promise<number>;

  openDashboard?: () => Promise<void>;
  togglePageOverlay?: () => Promise<void>;
  getWebRequests?: (tabId?: number) => Promise<{ entries: RawWebRequestEntry[]; paused: boolean }>;
  clearWebRequests?: (tabId?: number) => Promise<void>;
  setWebRequestPaused?: (paused: boolean) => Promise<boolean>;
  checkForUpdate?: (force?: boolean) => Promise<UpdateCheckResult>;
  getTabClosed?: () => Promise<boolean>;
  setTabClosed?: (closed: boolean) => Promise<void>;
}
