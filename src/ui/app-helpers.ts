import type { JSX } from 'preact';
import type { Dispatch, StateUpdater } from 'preact/hooks';

type StateSetter<T> = Dispatch<StateUpdater<T>>;
import type { CopiAdapter } from '../adapters/types';
import { encodeShareString } from '../core/crypto';
import { exportCookieHeader, exportCurlSnippet, exportEditThisCookieJson, exportSessionBundle } from '../core/formats';
import { parseSettingsBackup, togglePageUnlocker, unregisterAllServiceWorkers } from '../core/page-utils';
import type { I18nDict } from '../core/i18n';
import { sharedNetworkHook } from '../core/network';
import { sharedWatcher } from '../core/watcher';
import type { AdapterCapabilities, AppLocale, CookieItem, CopiSettings, FreezeRule, SessionProfile, SnippetItem, StorageEntry } from '../types';
import type { CommandItem } from './components/CommandPalette';

export type CopiTabId = 'cookies' | 'storage' | 'watcher' | 'tokens' | 'vault' | 'network' | 'console' | 'tools';
export type DockMode = 'float' | 'bottom' | 'right';
export type ResizeDir = 'se' | 'sw' | 'e' | 'w' | 's';
export interface FabPoint { x: number; y: number; }
export interface WinBox { x: number; y: number; w: number; h: number; }
export interface TabDef { id: CopiTabId; label: string; count?: number; }

export const VALID_TABS: CopiTabId[] = ['cookies', 'storage', 'watcher', 'tokens', 'vault', 'network', 'console', 'tools'];
export const LOCAL_THEME_KEY = 'copi_theme';
const INTERNAL_THEME_KEY = '__copi_theme__';

export function readCachedTheme(): 'dark' | 'light' {
  try {
    const direct = window.localStorage.getItem(LOCAL_THEME_KEY) || window.localStorage.getItem(INTERNAL_THEME_KEY);
    if (direct === 'light' || direct === 'dark') return direct;
    const rawSettings = window.localStorage.getItem('__copi_settings_v1__');
    if (rawSettings) {
      const parsed = JSON.parse(rawSettings) as { theme?: string };
      if (parsed.theme === 'light' || parsed.theme === 'dark') return parsed.theme;
    }
  } catch { /* ignore restricted storage */ }
  return 'dark';
}

export function writeCachedTheme(next: 'dark' | 'light'): void {
  sharedWatcher.withInternalMutation(() => {
    try {
      window.localStorage.setItem(LOCAL_THEME_KEY, next);
      window.localStorage.setItem(INTERNAL_THEME_KEY, next);
    } catch { /* ignore quota or restricted storage */ }
  });
}

export function resolveInitialTheme(s: CopiSettings): 'dark' | 'light' {
  const localTheme = readCachedTheme();
  let hasDirectLocal = false;
  try {
    const direct = window.localStorage.getItem(LOCAL_THEME_KEY);
    hasDirectLocal = direct === 'light' || direct === 'dark';
  } catch { /* ignore */ }
  return hasDirectLocal ? localTheme : s.theme === 'light' || s.theme === 'dark' ? s.theme : localTheme;
}

export function clampFabPos(pos: FabPoint): FabPoint {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  return { x: Math.max(8, Math.min(Math.max(8, vw - 60), pos.x)), y: Math.max(8, Math.min(Math.max(8, vh - 60), pos.y)) };
}

export function defaultWinPos(): WinBox {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 960;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 668;
  return { x: typeof window !== 'undefined' ? Math.max(16, vw - 960) : 40, y: 44, w: typeof window !== 'undefined' ? Math.min(940, vw - 32) : 920, h: typeof window !== 'undefined' ? Math.min(600, vh - 88) : 580 };
}

export function defaultFabPos(): FabPoint {
  return { x: typeof window !== 'undefined' ? Math.max(12, window.innerWidth - 68) : 20, y: typeof window !== 'undefined' ? Math.max(80, window.innerHeight - 120) : 200 };
}

export function clampWinPos(pos: WinBox): WinBox {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1024;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 768;
  const w = Math.max(360, Math.min(Math.max(360, vw - 16), pos.w));
  const h = Math.max(280, Math.min(Math.max(280, vh - 16), pos.h));
  return { x: Math.max(0, Math.min(Math.max(0, vw - 160), pos.x)), y: Math.max(0, Math.min(Math.max(0, vh - 60), pos.y)), w, h };
}

export async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fallback below */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;opacity:0;left:-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

export function entriesToRecord(entries: StorageEntry[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const e of entries) out[e.key] = e.value;
  return out;
}

export function createSessionSnapshot(
  name: string, origin: string, domain: string, cookies: CookieItem[], localEntries: StorageEntry[], sessionEntries: StorageEntry[],
): SessionProfile {
  const now = Date.now();
  return {
    id: `auto-${now.toString(36)}`, name, origin, domain, createdAt: now, updatedAt: now,
    cookies: cookies.map((c) => ({ ...c })), localStorage: entriesToRecord(localEntries), sessionStorage: entriesToRecord(sessionEntries),
  };
}

export async function saveAndPruneAutoBackup(adapter: CopiAdapter, snap: SessionProfile): Promise<void> {
  try {
    await adapter.saveProfile(snap);
    const autoList = (await adapter.listProfiles()).filter((p) => p.name.startsWith('[Auto-Backup]')).sort((a, b) => b.createdAt - a.createdAt);
    for (const old of autoList.slice(3)) await adapter.deleteProfile(old.id).catch(() => {});
  } catch { /* do not block destructive action if vault storage is full */ }
}

export async function clearOriginData(adapter: CopiAdapter, domain: string, tabId?: number): Promise<void> {
  await adapter.clearCookies(domain);
  await adapter.clearStorage('localStorage', tabId);
  await adapter.clearStorage('sessionStorage', tabId);
  for (const db of await adapter.listIndexedDbs(tabId).catch(() => [])) await adapter.deleteIndexedDbDatabase(db.name, tabId).catch(() => {});
  for (const b of await adapter.listCacheBuckets(tabId).catch(() => [])) await adapter.deleteCacheBucket(b.name, tabId).catch(() => {});
  if (adapter.capabilities.canHookPage) await unregisterAllServiceWorkers().catch(() => {});
}

export async function restoreSettingsBackup(adapter: CopiAdapter, raw: string): Promise<{
  merged: CopiSettings; freezeRules: FreezeRule[]; snippets: SnippetItem[];
}> {
  const backup = parseSettingsBackup(raw);
  const merged: CopiSettings = { ...(await adapter.getSettings()), ...backup.settings, mockRules: backup.mockRules };
  await adapter.saveSettings(merged);
  await adapter.saveFreezeRules(backup.freezeRules);
  await adapter.saveSnippets(backup.snippets);
  sharedNetworkHook.setMockRules(backup.mockRules);
  return { merged, freezeRules: backup.freezeRules, snippets: backup.snippets };
}

export function buildTabDefs(dict: I18nDict, c: { cookies: number; storage: number; watcher: number; tokens: number; vault: number; network: number; console: number }): TabDef[] {
  return [
    { id: 'cookies', label: dict.tabCookies, count: c.cookies }, { id: 'storage', label: dict.tabStorage, count: c.storage },
    { id: 'watcher', label: dict.tabWatcher, count: c.watcher }, { id: 'tokens', label: dict.tabTokens, count: c.tokens },
    { id: 'vault', label: dict.tabVault, count: c.vault }, { id: 'network', label: dict.tabNetwork, count: c.network },
    { id: 'console', label: dict.tabConsole, count: c.console }, { id: 'tools', label: dict.tabTools },
  ];
}

export function toggleNormalizedDomain(list: string[], domain: string): { clean: string; exists: boolean; next: string[] } | null {
  const clean = domain.replace(/^\./, '').toLowerCase();
  if (!clean || clean === '*') return null;
  const exists = list.some((p) => p.toLowerCase() === clean);
  return { clean, exists, next: exists ? list.filter((p) => p.toLowerCase() !== clean) : [...list, clean] };
}

export function isDomainInList(list: readonly string[] | undefined, domain: string): boolean {
  if (!list || list.length === 0) return false;
  const clean = domain.replace(/^\./, '').toLowerCase();
  if (!clean || clean === '*') return false;
  return list.some((item) => {
    const entry = item.replace(/^\./, '').toLowerCase();
    return entry !== '' && (clean === entry || clean.endsWith(`.${entry}`));
  });
}

export function readCachedFabHidden(hostname?: string): boolean {
  try {
    const host = hostname ?? (typeof location !== 'undefined' ? location.hostname : '');
    const raw = window.localStorage.getItem('__copi_settings_v1__');
    if (!raw || !host) return false;
    const parsed = JSON.parse(raw) as { fabHiddenDomains?: string[] };
    return isDomainInList(parsed.fabHiddenDomains, host);
  } catch {
    return false;
  }
}

export function computePanelLayout(
  displayMode: 'overlay' | 'full', dock: DockMode, sheetHeightVh: number, rightDockWidth: number, winPos: WinBox,
): { panelClasses: string; panelStyle: JSX.CSSProperties | undefined } {
  const panelClasses = [
    'copi-panel', displayMode === 'full' ? 'mode-full' : '',
    displayMode === 'overlay' && dock === 'bottom' ? 'dock-bottom' : '',
    displayMode === 'overlay' && dock === 'right' ? 'dock-right' : '',
  ].filter(Boolean).join(' ');
  const sheetVars = { '--copi-sheet-h': `${sheetHeightVh}vh`, '--copi-sheet-hd': `${sheetHeightVh}dvh` };
  const maxRightW = typeof window !== 'undefined' ? Math.max(320, window.innerWidth - 24) : rightDockWidth;
  const panelStyle: JSX.CSSProperties | undefined = displayMode === 'full' ? undefined
    : dock === 'bottom' ? ({ height: `${sheetHeightVh}vh`, ...sheetVars } as JSX.CSSProperties)
    : dock === 'right' ? ({ width: `${Math.min(rightDockWidth, maxRightW)}px`, ...sheetVars } as JSX.CSSProperties)
    : ({ left: `${winPos.x}px`, top: `${winPos.y}px`, width: `${winPos.w}px`, height: `${winPos.h}px`, ...sheetVars } as JSX.CSSProperties);
  return { panelClasses, panelStyle };
}

function trackPointerGesture(e: PointerEvent, capture: boolean, onMove: (ev: PointerEvent) => void, onEnd: (ev: PointerEvent) => void): void {
  const cleanup = () => {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', handleUp);
    if (capture) window.removeEventListener('pointercancel', cleanup);
  };
  const handleUp = (ev: PointerEvent) => { cleanup(); onEnd(ev); };
  if (capture) {
    try { (e.currentTarget as HTMLElement | null)?.setPointerCapture?.(e.pointerId); } catch { /* ignore synthetic pointer events */ }
  }
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', handleUp);
  if (capture) window.addEventListener('pointercancel', cleanup);
}

export function beginFabDrag(
  e: PointerEvent, fabPos: FabPoint, setFabPos: StateSetter<FabPoint>, onTapOpen: () => void, onPersist: (pos: FabPoint) => void,
): void {
  const startX = e.clientX;
  const startY = e.clientY;
  let moved = false;
  trackPointerGesture(e, false, (ev) => {
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
    setFabPos({ x: Math.max(8, Math.min(window.innerWidth - 60, fabPos.x + dx)), y: Math.max(8, Math.min(window.innerHeight - 60, fabPos.y + dy)) });
  }, (ev) => {
    if (!moved) { onTapOpen(); return; }
    const snapRight = ev.clientX > window.innerWidth / 2;
    setFabPos((pos) => {
      const snapped = clampFabPos({ x: snapRight ? window.innerWidth - 64 : 10, y: pos.y });
      onPersist(snapped);
      return snapped;
    });
  });
}

export function beginSheetDrag(
  e: PointerEvent, setSheetHeightVh: StateSetter<number>, setOpen: StateSetter<boolean>, onPersistHeight: (vh: number) => void,
): void {
  e.preventDefault();
  const startY = e.clientY;
  let moved = false;
  trackPointerGesture(e, true, (ev) => {
    if (Math.abs(ev.clientY - startY) > 6) moved = true;
    const vh = window.innerHeight || 1;
    const nextPct = Math.round(((vh - ev.clientY) / vh) * 100);
    setSheetHeightVh(nextPct < 20 ? 20 : Math.max(28, Math.min(96, nextPct)));
  }, (ev) => {
    if (!moved) {
      setSheetHeightVh((h) => { const next = h >= 86 ? 48 : 94; onPersistHeight(next); return next; });
      return;
    }
    const finalPct = Math.round((((window.innerHeight || 1) - ev.clientY) / (window.innerHeight || 1)) * 100);
    if (finalPct < 20) { setOpen(false); setSheetHeightVh(72); onPersistHeight(72); }
    else onPersistHeight(Math.max(28, Math.min(96, finalPct)));
  });
}

export function beginWindowDrag(
  e: PointerEvent, displayMode: 'overlay' | 'full', dock: DockMode, winPos: WinBox, setWinPos: StateSetter<WinBox>, onPersistWin: (pos: WinBox) => void,
): void {
  if (displayMode === 'full' || dock !== 'float' || window.innerWidth <= 720) return;
  if ((e.target as HTMLElement).closest('button, select, input')) return;
  const startX = e.clientX;
  const startY = e.clientY;
  const orig = { ...winPos };
  let latest = orig;
  trackPointerGesture(e, false, (ev) => {
    latest = clampWinPos({ ...orig, x: orig.x + (ev.clientX - startX), y: orig.y + (ev.clientY - startY) });
    setWinPos(latest);
  }, () => onPersistWin(latest));
}

export function beginWindowResize(
  dir: ResizeDir, e: PointerEvent, winPos: WinBox, setWinPos: StateSetter<WinBox>, onPersistWin: (pos: WinBox) => void,
): void {
  e.preventDefault();
  e.stopPropagation();
  const startX = e.clientX;
  const startY = e.clientY;
  const orig = { ...winPos };
  let latest = orig;
  trackPointerGesture(e, true, (ev) => {
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    let nextX = orig.x;
    let nextW = orig.w;
    let nextH = orig.h;
    if (dir === 'se' || dir === 'e') nextW = Math.max(340, orig.w + dx);
    else if (dir === 'sw' || dir === 'w') {
      const clampedW = Math.max(340, orig.w - dx);
      nextX = orig.x + (orig.w - clampedW);
      nextW = clampedW;
    }
    if (dir === 'se' || dir === 'sw' || dir === 's') nextH = Math.max(260, orig.h + dy);
    latest = clampWinPos({ x: nextX, y: orig.y, w: nextW, h: nextH });
    setWinPos(latest);
  }, () => onPersistWin(latest));
}

export function beginRightDockResize(
  e: PointerEvent, rightDockWidth: number, setRightDockWidth: StateSetter<number>, onPersistWidth: (width: number) => void,
): void {
  e.preventDefault();
  e.stopPropagation();
  let latestW = rightDockWidth;
  trackPointerGesture(e, true, (ev) => {
    const maxW = Math.max(340, (window.innerWidth || 1024) - 36);
    latestW = Math.max(320, Math.min(maxW, Math.round((window.innerWidth || 1024) - ev.clientX)));
    setRightDockWidth(latestW);
  }, () => onPersistWidth(latestW));
}

export interface BuildAppCommandsParams {
  tabDefs: TabDef[]; cookies: CookieItem[]; localEntries: StorageEntry[]; sessionEntries: StorageEntry[];
  ctx: { origin: string; domain: string; url: string }; theme: 'dark' | 'light'; locale: AppLocale;
  maskSecrets: boolean; autoRefresh: boolean; flowBaseline: SessionProfile | null;
  displayMode: 'overlay' | 'full'; capabilities: AdapterCapabilities;
  changeTab: (tab: CopiTabId) => void; refreshData: () => void;
  onJumpToFlowDiff: () => void; onCaptureBaseline: () => void;
  toggleAutoRefresh: () => void; toggleMaskSecrets: () => void;
  toggleTheme: () => void; toggleLocale: () => void;
  onToggleProtectDomain: (domain: string) => void; onToggleAutoAttachDomain: (domain: string) => void;
  hideFabTemporarily: () => void; onToggleFabHiddenDomain?: (domain: string) => void; onHardResetOrigin: () => void;
  onSearchCookie: (name: string) => void;
  handleCopy: (text: string, label?: string) => Promise<void>; notify: (msg: string) => void;
}

export function buildAppCommands(p: BuildAppCommandsParams): CommandItem[] {
  const buildBundle = () => exportSessionBundle({
    origin: p.ctx.origin, domain: p.ctx.domain, cookies: p.cookies,
    localStorage: entriesToRecord(p.localEntries), sessionStorage: entriesToRecord(p.sessionEntries),
  });
  const list: CommandItem[] = p.tabDefs.map((t) => ({ id: `nav-${t.id}`, group: 'Tab', label: `Open ${t.label}`, run: () => p.changeTab(t.id) }));
  list.push(
    { id: 'act-refresh', group: 'Action', label: 'Refresh cookies & storage', run: () => p.refreshData() },
    { id: 'act-flow-diff', group: 'Action', label: p.flowBaseline ? 'Show Flow Diff (Baseline → Live)' : 'Capture Flow Baseline (for Diff)', run: () => (p.flowBaseline ? p.onJumpToFlowDiff() : p.onCaptureBaseline()) },
    { id: 'act-autorefresh', group: 'Action', label: p.autoRefresh ? 'Disable Auto-Refresh (2s)' : 'Enable Auto-Refresh (2s)', run: () => p.toggleAutoRefresh() },
    { id: 'act-mask', group: 'View', label: p.maskSecrets ? 'Unmask Secrets (show raw values)' : 'Mask Secrets (safe screenshot mode)', run: () => p.toggleMaskSecrets() },
    { id: 'act-copy-hdr', group: 'Export', label: 'Copy Cookie: header', run: () => p.handleCopy(exportCookieHeader(p.cookies), 'Cookie header copied') },
    { id: 'act-copy-ck-json', group: 'Export', label: `Copy All Cookies JSON (${p.cookies.length})`, run: () => p.handleCopy(exportEditThisCookieJson(p.cookies), `Copied ${p.cookies.length} cookie(s) JSON`) },
    { id: 'act-copy-ls', group: 'Export', label: `Copy All localStorage JSON (${p.localEntries.length})`, run: () => p.handleCopy(JSON.stringify(entriesToRecord(p.localEntries), null, 2), `Copied ${p.localEntries.length} localStorage key(s)`) },
    { id: 'act-copy-ss', group: 'Export', label: `Copy All sessionStorage JSON (${p.sessionEntries.length})`, run: () => p.handleCopy(JSON.stringify(entriesToRecord(p.sessionEntries), null, 2), `Copied ${p.sessionEntries.length} sessionStorage key(s)`) },
    { id: 'act-copy-bundle', group: 'Export', label: 'Copy Full Origin Bundle (Cookies + Storage)', run: () => p.handleCopy(buildBundle(), 'Full origin bundle copied') },
    { id: 'act-copy-share', group: 'Export', label: 'Copy Compact Share String (copi1:)', run: async () => { await p.handleCopy(await encodeShareString(buildBundle()), 'Compact share string (copi1:) copied'); } },
    { id: 'act-copy-curl', group: 'Export', label: 'Copy cURL snippet', run: () => p.handleCopy(exportCurlSnippet(p.cookies, p.ctx.url), 'cURL copied') },
    { id: 'act-theme', group: 'View', label: `Switch to ${p.theme === 'dark' ? 'Light' : 'Dark'} theme`, run: () => p.toggleTheme() },
    { id: 'act-lang', group: 'View', label: `Switch language to ${p.locale === 'en' ? 'Bahasa Indonesia' : 'English'}`, run: () => p.toggleLocale() },
    { id: 'act-protect', group: 'Safety', label: `Toggle protection for ${p.ctx.domain}`, run: () => p.onToggleProtectDomain(p.ctx.domain) },
  );
  if (p.capabilities.runtime === 'extension' && p.ctx.domain && p.ctx.domain !== '*') {
    list.push({ id: 'act-auto-attach', group: 'View', label: `Toggle Auto-Open Overlay on ${p.ctx.domain}`, run: () => p.onToggleAutoAttachDomain(p.ctx.domain) });
  }
  if (p.displayMode === 'overlay') {
    list.push({ id: 'act-hide-fab', group: 'View', label: 'Hide Floating Button (3-finger tap / Alt+Shift+C to restore)', run: () => p.hideFabTemporarily() });
    if (p.onToggleFabHiddenDomain && p.ctx.domain && p.ctx.domain !== '*') {
      list.push({ id: 'act-hide-fab-domain', group: 'View', label: `Toggle Always Hide Icon on ${p.ctx.domain}`, run: () => p.onToggleFabHiddenDomain!(p.ctx.domain) });
    }
  }
  if (p.capabilities.canHookPage) {
    list.push({ id: 'act-unlock', group: 'Tools', label: 'Toggle Copy & Right-Click Unlocker', run: () => p.notify(togglePageUnlocker() ? 'Copy & right-click unlocked.' : 'Unlocker disabled.') });
  }
  list.push({ id: 'act-reset', group: 'Danger', label: `Hard Reset Origin (${p.ctx.domain})`, run: () => { if (confirm(`Hard reset ALL data for ${p.ctx.domain}?`)) p.onHardResetOrigin(); } });
  for (const c of p.cookies.slice(0, 12)) {
    list.push({ id: `ck-${c.domain}-${c.name}`, group: 'Cookie', label: `${c.name}`, hint: c.domain, run: () => p.onSearchCookie(c.name) });
  }
  return list;
}
