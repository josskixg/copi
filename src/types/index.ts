import type { COPI_SCHEMA_VERSION } from '../version';

export type RuntimeMode = 'extension' | 'userscript' | 'standalone';

export type SameSiteMode = 'unspecified' | 'no_restriction' | 'lax' | 'strict';

export type AppLocale = 'en' | 'id';

export interface AdapterCapabilities {
  runtime: RuntimeMode;
  canCrossOriginCookies: boolean;
  canReadHttpOnly: boolean;
  canCrossTabStorage: boolean;
  canPersistentVault: boolean;
  canHookPage: boolean;
  label: string;
}

export interface CookieItem {
  name: string;
  value: string;
  domain: string;
  path: string;
  secure?: boolean;
  httpOnly?: boolean;
  sameSite?: SameSiteMode;
  expirationDate?: number; // Unix seconds
  hostOnly?: boolean;
  session?: boolean;
  storeId?: string;
  partitionKey?: string;
}

export interface CookieMutationInput {
  name: string;
  value: string;
  domain?: string;
  path?: string;
  secure?: boolean;
  httpOnly?: boolean;
  sameSite?: SameSiteMode;
  expirationDate?: number;
  url?: string;
  storeId?: string;
  partitionKey?: string;
}

export interface DomainSummary {
  domain: string;
  count: number;
  httpOnlyCount: number;
}

export interface TabTarget {
  id: number;
  title: string;
  url: string;
  origin: string;
  active: boolean;
}

export interface StorageEntry {
  key: string;
  value: string;
  size: number;
}

export interface IndexedDbRecord {
  key: string;
  rawKey: unknown;
  value: unknown;
}

export interface IndexedDbStoreInfo {
  name: string;
  keyPath: string | string[] | null;
  autoIncrement: boolean;
  count: number;
}

export interface IndexedDbInfo {
  name: string;
  version: number;
  stores: IndexedDbStoreInfo[];
}

export interface CacheEntryInfo {
  url: string;
  method: string;
  status: number;
  contentType: string;
  size: number;
}

export interface CacheBucketInfo {
  name: string;
  entries: CacheEntryInfo[];
}

export type WatchTargetType = 'cookie' | 'localStorage' | 'sessionStorage';
export type WatchActionType = 'set' | 'remove' | 'clear' | 'blocked';

export interface WatcherEvent {
  id: string;
  timestamp: number;
  target: WatchTargetType;
  action: WatchActionType;
  key: string;
  before: string | null;
  after: string | null;
  stack: string;
  caller: string;
  source?: 'page' | 'extension';
}

export interface FreezeRule {
  id: string;
  target: WatchTargetType;
  key: string;
  domain?: string;
  lockedValue: string | null; // null means freeze as deleted/absent
  enabled: boolean;
  createdAt: number;
}

export interface SessionProfile {
  id: string;
  name: string;
  origin: string;
  domain: string;
  createdAt: number;
  updatedAt: number;
  notes?: string;
  cookies: CookieItem[];
  localStorage: Record<string, string>;
  sessionStorage: Record<string, string>;
}

export interface NetworkEntry {
  id: string;
  timestamp: number;
  kind: 'fetch' | 'xhr' | 'beacon';
  method: string;
  url: string;
  status: number;
  statusText: string;
  durationMs: number;
  requestHeaders: Record<string, string>;
  requestBody: string | null;
  responseHeaders: Record<string, string>;
  responseBody: string | null;
  error?: string;
  mocked?: boolean;
  opaque?: boolean;
  aborted?: boolean;
  credentials?: RequestCredentials;
}

export interface MockRule {
  id: string;
  enabled: boolean;
  method: string; // 'ALL' | 'GET' | 'POST' | ...
  urlPattern: string; // substring or regex when isRegex=true
  isRegex?: boolean;
  action: 'block' | 'mock';
  status: number;
  contentType: string;
  responseBody: string;
}

export interface WebSocketFrame {
  id: string;
  timestamp: number;
  url: string;
  direction: 'open' | 'send' | 'receive' | 'close' | 'error';
  data: string;
  size: number;
}

export interface RawWebRequestEntry {
  id: string;
  requestId: string;
  tabId: number;
  timestamp: number;
  method: string;
  url: string;
  type: string;
  statusCode: number;
  statusLine: string;
  durationMs: number;
  requestHeaders: Record<string, string>;
  responseHeaders: Record<string, string>;
  cookieHeader: string;
  setCookieLines: string[];
  error?: string;
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  currentVersion: string;
  latestVersion: string;
  releaseUrl: string;
  checkedAt: number;
  error?: string;
}

export interface SnippetItem {
  id: string;
  name: string;
  code: string;
  autoRunDomain?: string;
  enabled?: boolean;
  createdAt: number;
}

export type ConsoleLevel = 'log' | 'info' | 'warn' | 'error' | 'result';

export interface ConsoleEntry {
  id: string;
  timestamp: number;
  level: ConsoleLevel;
  text: string;
  isCommand?: boolean;
}

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  raw: string;
  issuedAt?: number;
  expiresAt?: number;
  isExpired?: boolean;
  expiresInText?: string;
}

export interface TokenFinding {
  id: string;
  source: 'cookie' | 'localStorage' | 'sessionStorage' | 'network';
  location: string;
  kind: 'jwt' | 'bearer' | 'csrf' | 'api-key' | 'session-token';
  value: string;
  preview: string;
  jwt?: DecodedJwt;
}

export type AuditSeverity = 'critical' | 'warn' | 'info';

export interface CookieAuditIssue {
  id: string;
  severity: AuditSeverity;
  code: string;
  cookieName?: string;
  domain?: string;
  title: string;
  detail: string;
}

export interface CookieAuditReport {
  score: number; // 0..100
  totalCookies: number;
  httpOnlyCount: number;
  secureCount: number;
  headerBytes: number;
  issues: CookieAuditIssue[];
}

export interface DiffEntry<T = string> {
  key: string;
  status: 'added' | 'removed' | 'changed';
  before: T | null;
  after: T | null;
}

export interface SessionDiffReport {
  cookies: DiffEntry[];
  localStorage: DiffEntry[];
  sessionStorage: DiffEntry[];
  totalChanges: number;
}

export interface PickedElementInfo {
  tag: string;
  id: string;
  classes: string[];
  selector: string;
  xpath: string;
  textPreview: string;
  html: string;
  rect: { width: number; height: number; x: number; y: number };
  styles: Record<string, string>;
}

export interface EnvironmentInfo {
  url: string;
  origin: string;
  userAgent: string;
  language: string;
  platform: string;
  online: boolean;
  cookieEnabled: boolean;
  referrer: string;
  viewport: string;
  screen: string;
  dpr: number;
  storageUsageBytes: number | null;
  storageQuotaBytes: number | null;
  serviceWorkers: Array<{ scope: string; scriptURL: string; state: string }>;
}

export interface CopiSessionBundle {
  format: 'copi-session-bundle';
  version: typeof COPI_SCHEMA_VERSION;
  exportedAt: string;
  origin: string;
  domain: string;
  cookies: CookieItem[];
  localStorage: Record<string, string>;
  sessionStorage: Record<string, string>;
}

export interface EncryptedCopiPayload {
  format: 'copi-encrypted-bundle';
  version: typeof COPI_SCHEMA_VERSION;
  alg: 'AES-256-GCM';
  kdf: 'PBKDF2-SHA256';
  iterations: number;
  salt: string;
  iv: string;
  ciphertext: string;
}

export interface CopiSettings {
  theme: 'dark' | 'light';
  locale: AppLocale;
  autoAttachDomains: string[];
  protectedDomains: string[];
  watcherEnabled: boolean;
  networkEnabled: boolean;
  consoleEnabled: boolean;
  dock?: 'float' | 'bottom' | 'right';
  sheetHeightVh?: number;
  rightDockWidth?: number;
  activeTab?: string;
  winPos?: { x: number; y: number; w: number; h: number };
  fabPos?: { x: number; y: number };
  maskSecrets?: boolean;
  autoRefresh?: boolean;
  mockRules?: MockRule[];
  pinnedCookies?: string[];
  pinnedStorage?: string[];
  fabHiddenDomains?: string[];
}
