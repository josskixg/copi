import type { JSX } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CopiAdapter } from '../adapters/types';
import { sharedConsoleHook } from '../core/console-hook';
import { getRegistrableDomain } from '../core/cookie-utils';
import { scanForTokens } from '../core/decoders';
import { exportEditThisCookieJson, exportSessionBundle } from '../core/formats';
import { getDict } from '../core/i18n';
import { sharedNetworkHook } from '../core/network';
import { runSnippetCode } from '../core/page-utils';
import { readTabClosedState, writeTabClosedState } from '../core/tab-state';
import { sharedWatcher } from '../core/watcher';
import type {
  AppLocale, ConsoleEntry, CookieItem, CopiSettings, DomainSummary, FreezeRule,
  MockRule, NetworkEntry, SessionProfile, SnippetItem, StorageEntry, TabTarget, UpdateCheckResult, WatcherEvent, WebSocketFrame,
} from '../types';
import {
  beginFabDrag, beginRightDockResize, beginSheetDrag, beginWindowDrag, beginWindowResize, buildAppCommands,
  buildTabDefs, clampFabPos, clampWinPos, clearOriginData, computePanelLayout, copyTextSafe, type CopiTabId,
  createSessionSnapshot, defaultFabPos, defaultWinPos, type DockMode, entriesToRecord, isDomainInList, readCachedFabHidden,
  readCachedTheme, type ResizeDir, resolveInitialTheme, restoreSettingsBackup, saveAndPruneAutoBackup, toggleNormalizedDomain,
  VALID_TABS, writeCachedTheme,
} from './app-helpers';
import { AppHeader } from './components/AppHeader';
import { CommandPalette } from './components/CommandPalette';
import { ConsoleTab } from './components/ConsoleTab';
import { CookieTab } from './components/CookieTab';
import { NetworkTab } from './components/NetworkTab';
import { StorageTab } from './components/StorageTab';
import { TokensTab } from './components/TokensTab';
import { ToolsTab } from './components/ToolsTab';
import { VaultTab } from './components/VaultTab';
import { WatcherTab } from './components/WatcherTab';
import { CloseIcon, CookieLogoIcon } from './icons';

export type { CopiTabId, DockMode };
export interface AppProps { adapter: CopiAdapter; displayMode: 'overlay' | 'full'; initialOpen?: boolean; isPopup?: boolean; }
interface ToastState { message: string; undo?: { label: string; run: () => Promise<void> }; }

export function App({ adapter, displayMode, initialOpen = true, isPopup = false }: AppProps): JSX.Element {
  const [open, setOpen] = useState(displayMode === 'full' ? true : initialOpen);
  const [fabHidden, setFabHidden] = useState(() => displayMode === 'overlay' && !initialOpen && (readTabClosedState() || readCachedFabHidden()));
  const [fabHiddenDomains, setFabHiddenDomains] = useState<string[]>([]);
  const [hiddenForPicker, setHiddenForPicker] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>(() => readCachedTheme());
  const [locale, setLocale] = useState<AppLocale>('en');
  const [dock, setDock] = useState<DockMode>('float');
  const [sheetHeightVh, setSheetHeightVh] = useState<number>(72);
  const [rightDockWidth, setRightDockWidth] = useState<number>(560);
  const [activeTab, setActiveTab] = useState<CopiTabId>('cookies');
  const [maskSecrets, setMaskSecrets] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [flowBaseline, setFlowBaseline] = useState<SessionProfile | null>(null);
  const [jumpToDiffSeq, setJumpToDiffSeq] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [ctx, setCtx] = useState({ origin: '', domain: '', url: '' });
  const [domains, setDomains] = useState<DomainSummary[]>([]);
  const [selectedDomain, setSelectedDomain] = useState<string>('');
  const [protectedDomains, setProtectedDomains] = useState<string[]>([]);
  const [autoAttachDomains, setAutoAttachDomains] = useState<string[]>([]);
  const [pinnedCookies, setPinnedCookies] = useState<string[]>([]);
  const [pinnedStorage, setPinnedStorage] = useState<string[]>([]);
  const [tabs, setTabs] = useState<TabTarget[]>([]);
  const [selectedTabId, setSelectedTabId] = useState<number | undefined>(undefined);
  const [cookies, setCookies] = useState<CookieItem[]>([]);
  const [localEntries, setLocalEntries] = useState<StorageEntry[]>([]);
  const [sessionEntries, setSessionEntries] = useState<StorageEntry[]>([]);
  const [idbCount, setIdbCount] = useState(0);
  const [cacheCount, setCacheCount] = useState(0);
  const [profiles, setProfiles] = useState<SessionProfile[]>([]);
  const [freezeRules, setFreezeRules] = useState<FreezeRule[]>([]);
  const [snippets, setSnippets] = useState<SnippetItem[]>([]);
  const [watcherEvents, setWatcherEvents] = useState<WatcherEvent[]>(() => sharedWatcher.getEvents());
  const [networkEntries, setNetworkEntries] = useState<NetworkEntry[]>(() => sharedNetworkHook.getEntries());
  const [wsFrames, setWsFrames] = useState<WebSocketFrame[]>(() => sharedNetworkHook.getWsFrames());
  const [mockRules, setMockRules] = useState<MockRule[]>(() => sharedNetworkHook.getMockRules());
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>(() => sharedConsoleHook.getEntries());
  const [winPos, setWinPos] = useState(defaultWinPos);
  const [fabPos, setFabPos] = useState(defaultFabPos);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);

  const dict = getDict(locale);
  const autoRunDoneRef = useRef(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const toastTimer = useRef<number | null>(null);

  const notify = useCallback((message: string, undo?: { label: string; run: () => Promise<void> }) => {
    setToast({ message, undo });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 6000 : 2500);
  }, []);

  const handleCopy = useCallback(async (text: string, label = 'Copied to clipboard') => {
    notify((await copyTextSafe(text)) ? label : 'Failed to copy to clipboard.');
  }, [notify]);

  const refreshIdbAndCacheCounts = useCallback(async (tabId?: number) => {
    const [idbList, cacheList] = await Promise.all([adapter.listIndexedDbs(tabId).catch(() => []), adapter.listCacheBuckets(tabId).catch(() => [])]);
    setIdbCount(idbList.length); setCacheCount(cacheList.length);
  }, [adapter]);

  const refreshData = useCallback(async (overrideDomain?: string, overrideTabId?: number, includeHeavy = false) => {
    try {
      const targetTab = overrideTabId ?? selectedTabId;
      const [contextInfo, domList, tabList, profList, rulesList, snipList] = await Promise.all([
        adapter.getCurrentContext(targetTab), adapter.listDomains(), adapter.listTabs(),
        adapter.listProfiles(), adapter.getFreezeRules(), adapter.listSnippets(),
      ]);
      setCtx(contextInfo); setDomains(domList); setTabs(tabList);
      setProfiles(profList); setFreezeRules(rulesList); setSnippets(snipList);

      if (adapter.capabilities.canHookPage && !autoRunDoneRef.current && contextInfo.domain) {
        autoRunDoneRef.current = true;
        const host = contextInfo.domain.toLowerCase();
        for (const s of snipList) {
          if (s.autoRunDomain && (host === s.autoRunDomain || host.endsWith(`.${s.autoRunDomain}`))) runSnippetCode(s.code);
        }
      }

      let effectiveDomain = overrideDomain ?? selectedDomain;
      if (!effectiveDomain) {
        effectiveDomain = adapter.capabilities.canCrossOriginCookies
          ? (getRegistrableDomain(contextInfo.domain) || domList[0]?.domain || '*')
          : contextInfo.domain;
        setSelectedDomain(effectiveDomain);
      }

      let effectiveTab = targetTab;
      if (effectiveTab === undefined && adapter.capabilities.canCrossTabStorage && tabList.length > 0) {
        effectiveTab = (tabList.find((t) => t.active) ?? tabList[0]).id;
        setSelectedTabId(effectiveTab);
      }

      const [cookieList, locList, sesList] = await Promise.all([
        adapter.getCookies(effectiveDomain),
        adapter.getStorage('localStorage', effectiveTab).catch(() => [] as StorageEntry[]),
        adapter.getStorage('sessionStorage', effectiveTab).catch(() => [] as StorageEntry[]),
      ]);
      setCookies(cookieList); setLocalEntries(locList); setSessionEntries(sesList);
      if (includeHeavy) void refreshIdbAndCacheCounts(effectiveTab);
    } catch (err) {
      notify(`Refresh error: ${err instanceof Error ? err.message : String(err)}`);
    }
  }, [adapter, selectedDomain, selectedTabId, notify, refreshIdbAndCacheCounts]);

  const persistSettings = useCallback(async (patch: Partial<CopiSettings>) => {
    try {
      await adapter.saveSettings({ ...(await adapter.getSettings()), ...patch });
    } catch { /* ignore storage quota or denied persistence */ }
  }, [adapter]);

  const applySharedSettings = (s: CopiSettings, nextTheme: 'dark' | 'light') => {
    setTheme(nextTheme); writeCachedTheme(nextTheme); setLocale(s.locale ?? 'en');
    setProtectedDomains(s.protectedDomains ?? []); setAutoAttachDomains(s.autoAttachDomains ?? []);
    setFabHiddenDomains(s.fabHiddenDomains ?? []);
    setPinnedCookies(s.pinnedCookies ?? []); setPinnedStorage(s.pinnedStorage ?? []);
    setMaskSecrets(Boolean(s.maskSecrets)); setAutoRefresh(Boolean(s.autoRefresh));
    if (s.dock === 'float' || s.dock === 'bottom' || s.dock === 'right') setDock(s.dock);
  };

  useEffect(() => {
    adapter.getSettings().then((s) => {
      applySharedSettings(s, resolveInitialTheme(s));
      if (typeof s.sheetHeightVh === 'number' && Number.isFinite(s.sheetHeightVh)) setSheetHeightVh(Math.max(28, Math.min(96, Math.round(s.sheetHeightVh))));
      if (typeof s.rightDockWidth === 'number' && Number.isFinite(s.rightDockWidth)) setRightDockWidth(Math.max(320, Math.min(1100, Math.round(s.rightDockWidth))));
      if (s.activeTab && VALID_TABS.includes(s.activeTab as CopiTabId)) setActiveTab(s.activeTab as CopiTabId);
      if (s.winPos && Number.isFinite(s.winPos.x) && Number.isFinite(s.winPos.y)) setWinPos(clampWinPos(s.winPos));
      if (s.fabPos && Number.isFinite(s.fabPos.x) && Number.isFinite(s.fabPos.y)) setFabPos(clampFabPos(s.fabPos));
      if (Array.isArray(s.mockRules) && s.mockRules.length > 0) sharedNetworkHook.setMockRules(s.mockRules);
      if (displayMode === 'overlay' && !initialOpen && isDomainInList(s.fabHiddenDomains, typeof location !== 'undefined' ? location.hostname : '')) setFabHidden(true);
    }).catch(() => {});
    if (displayMode === 'overlay' && !initialOpen) adapter.getTabClosed?.().then((closed) => { if (closed) setFabHidden(true); }).catch(() => {});
    refreshData(undefined, undefined, true);
    adapter.checkForUpdate?.(false).then((info) => { if (info) setUpdateInfo(info); }).catch(() => {});
  }, []);

  useEffect(() => {
    const onResize = () => { setFabPos(clampFabPos); setWinPos(clampWinPos); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!autoRefresh || !open) return;
    const timer = window.setInterval(() => { if (!document.hidden) void refreshData(); }, 2000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, open, refreshData]);

  useEffect(() => {
    const unsubWatch = sharedWatcher.subscribe(() => {
      setWatcherEvents([...sharedWatcher.getEvents()]);
      setFreezeRules([...sharedWatcher.getRules()]);
    });
    const unsubNet = sharedNetworkHook.subscribe(() => {
      setNetworkEntries([...sharedNetworkHook.getEntries()]);
      setWsFrames([...sharedNetworkHook.getWsFrames()]);
      setMockRules([...sharedNetworkHook.getMockRules()]);
    });
    const unsubCon = sharedConsoleHook.subscribe(() => setConsoleEntries([...sharedConsoleHook.getEntries()]));
    return () => { unsubWatch(); unsubNet(); unsubCon(); };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.code === 'KeyC' && displayMode === 'overlay') {
        e.preventDefault(); setFabHidden(false); writeTabClosedState(false); void adapter.setTabClosed?.(false); setOpen((v) => !v); return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && open) { e.preventDefault(); setCmdOpen((v) => !v); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [displayMode, open]);

  useEffect(() => {
    const onToggle = () => {
      if (displayMode !== 'overlay') return;
      setFabHidden(false); writeTabClosedState(false); void adapter.setTabClosed?.(false);
      setOpen((v) => { if (!v) refreshData(); return !v; });
    };
    window.addEventListener('copi:toggle-panel', onToggle);
    return () => window.removeEventListener('copi:toggle-panel', onToggle);
  }, [displayMode, refreshData]);

  useEffect(() => {
    if (displayMode !== 'overlay') return;
    const g = window as unknown as Record<string, Record<string, unknown>>;
    const existing = g.__COPI__ && typeof g.__COPI__ === 'object' ? g.__COPI__ : {};
    const copyJson = (json: string, msg: string) => { void handleCopy(json, msg); return json; };
    g.__COPI__ = {
      ...existing,
      toggle: typeof existing.toggle === 'function' ? existing.toggle : () => window.dispatchEvent(new CustomEvent('copi:toggle-panel')),
      copyCookies: () => copyJson(exportEditThisCookieJson(cookies), `Copied ${cookies.length} cookie(s) JSON`),
      copyLocal: () => copyJson(JSON.stringify(entriesToRecord(localEntries), null, 2), `Copied ${localEntries.length} localStorage key(s)`),
      copySession: () => copyJson(JSON.stringify(entriesToRecord(sessionEntries), null, 2), `Copied ${sessionEntries.length} sessionStorage key(s)`),
      exportBundle: () => exportSessionBundle({
        origin: ctx.origin, domain: ctx.domain, cookies,
        localStorage: entriesToRecord(localEntries), sessionStorage: entriesToRecord(sessionEntries),
      }),
    };
  }, [displayMode, cookies, localEntries, sessionEntries, ctx.origin, ctx.domain, handleCopy]);

  const toggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next); writeCachedTheme(next); await persistSettings({ theme: next });
  };
  const toggleLocale = async () => {
    const next: AppLocale = locale === 'en' ? 'id' : 'en';
    setLocale(next); await persistSettings({ locale: next });
    notify(next === 'id' ? 'Bahasa: Indonesia' : 'Language: English');
  };
  const toggleMaskSecrets = async () => {
    const next = !maskSecrets;
    setMaskSecrets(next); await persistSettings({ maskSecrets: next });
    notify(next ? 'Secret masking ON (Safe share mode).' : 'Secret masking OFF.');
  };
  const toggleAutoRefresh = async () => {
    const next = !autoRefresh;
    setAutoRefresh(next); await persistSettings({ autoRefresh: next });
    notify(next ? 'Auto-refresh ON (2s).' : 'Auto-refresh OFF.');
  };
  const changeDock = (next: DockMode) => { setDock(next); void persistSettings({ dock: next }); };
  const changeTab = (next: CopiTabId) => { setActiveTab(next); void persistSettings({ activeTab: next }); };
  const hideFabTemporarily = () => {
    setOpen(false); setFabHidden(true); writeTabClosedState(true); void adapter.setTabClosed?.(true);
    const how = adapter.capabilities.runtime === 'userscript' ? '3-finger tap / Alt+Shift+C / new tab' : 'Alt+Shift+C / new tab';
    notify(`Closed for this tab. Reopen via ${how}.`, { label: dict.undo, run: async () => { setFabHidden(false); writeTabClosedState(false); await adapter.setTabClosed?.(false); } });
  };
  const toggleSheetExpand = () => setSheetHeightVh((h) => {
    const next = h >= 86 ? 48 : 95; void persistSettings({ sheetHeightVh: next }); return next;
  });

  const handleToggleProtectDomain = async (domain: string) => {
    const res = toggleNormalizedDomain(protectedDomains, domain);
    if (!res) return;
    setProtectedDomains(res.next); await persistSettings({ protectedDomains: res.next });
    notify(res.exists ? `Unprotected "${res.clean}".` : `Protected "${res.clean}".`);
  };
  const handleToggleAutoAttachDomain = async (domain: string) => {
    const res = toggleNormalizedDomain(autoAttachDomains, domain);
    if (!res) return;
    setAutoAttachDomains(res.next); await persistSettings({ autoAttachDomains: res.next });
    notify(res.exists ? `Disabled auto-overlay on "${res.clean}".` : `Auto-open overlay enabled on "${res.clean}".`);
  };
  const handleToggleFabHiddenDomain = async (domain: string) => {
    const res = toggleNormalizedDomain(fabHiddenDomains, domain);
    if (!res) return;
    setFabHiddenDomains(res.next); await persistSettings({ fabHiddenDomains: res.next });
    if (res.exists) return notify(`Floating icon re-enabled on "${res.clean}".`);
    setOpen(false); setFabHidden(true);
    notify(`Icon hidden on "${res.clean}". Reopen via ${adapter.capabilities.runtime === 'userscript' ? '3-finger tap / ' : ''}Alt+Shift+C.`, {
      label: dict.undo,
      run: async () => { const u = res.next.filter((d) => d.toLowerCase() !== res.clean); setFabHiddenDomains(u); setFabHidden(false); await persistSettings({ fabHiddenDomains: u }); },
    });
  };
  const handleTogglePinCookie = (c: CookieItem) => setPinnedCookies((prev) => {
    const k = `${c.domain.replace(/^\./, '').toLowerCase()}|${c.name}`;
    const next = prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]; void persistSettings({ pinnedCookies: next }); return next;
  });
  const handleTogglePinStorage = (area: 'localStorage' | 'sessionStorage', storageKey: string) => setPinnedStorage((prev) => {
    const k = `${area}|${ctx.domain.replace(/^\./, '').toLowerCase()}|${storageKey}`;
    const next = prev.includes(k) ? prev.filter((x) => x !== k) : [...prev, k]; void persistSettings({ pinnedStorage: next }); return next;
  });
  const handleSaveSnippets = async (next: SnippetItem[]) => { setSnippets(next); await adapter.saveSnippets(next); };
  const syncFreezeRules = async (msg: string) => { const all = sharedWatcher.getRules(); await adapter.saveFreezeRules(all); setFreezeRules([...all]); notify(msg); };
  const toggleAndSaveFreeze = async (t: 'cookie' | 'localStorage' | 'sessionStorage', key: string, val: string | null, dom: string, label: string) => {
    const updated = sharedWatcher.toggleFreeze(t, key, val, dom); await syncFreezeRules(updated.enabled ? `Frozen ${label}.` : `Unfrozen "${key}".`);
  };
  const handleToggleCookieFreeze = (c: CookieItem) => toggleAndSaveFreeze('cookie', c.name, c.value, c.domain, `"${c.name}"`);
  const handleToggleStorageFreeze = (t: 'localStorage' | 'sessionStorage', e: StorageEntry) => toggleAndSaveFreeze(t, e.key, e.value, ctx.domain, `${t}["${e.key}"]`);
  const handleFreezeFromEvent = (ev: WatcherEvent) => toggleAndSaveFreeze(ev.target, ev.key, ev.after ?? ev.before, ctx.domain, `${ev.target}["${ev.key}"]`);
  const handleRemoveRule = async (id: string) => { sharedWatcher.removeRule(id); await syncFreezeRules('Freeze rule removed.'); };
  const handleToggleRule = async (id: string) => { const next = freezeRules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)); await adapter.saveFreezeRules(next); setFreezeRules(next); };
  const handleMockRulesChange = (rules: MockRule[]) => { void persistSettings({ mockRules: rules }); };

  const makeLiveSnapshot = useCallback(
    (name: string): SessionProfile => createSessionSnapshot(name, ctx.origin, ctx.domain, cookies, localEntries, sessionEntries),
    [cookies, localEntries, sessionEntries, ctx.origin, ctx.domain],
  );
  const saveAutoBackup = async (reason: string) => {
    if (cookies.length === 0 && localEntries.length === 0 && sessionEntries.length === 0) return;
    await saveAndPruneAutoBackup(adapter, makeLiveSnapshot(`[Auto-Backup] ${reason} (${new Date().toLocaleTimeString()})`));
  };
  const handleCaptureBaseline = () => {
    setFlowBaseline(makeLiveSnapshot(`Baseline (${new Date().toLocaleTimeString()})`));
    notify('Flow baseline captured. Perform actions, then click "Show Flow Diff".');
  };
  const handleRestoreBackup = async (raw: string) => {
    const { merged, freezeRules: rules, snippets: snips } = await restoreSettingsBackup(adapter, raw);
    applySharedSettings(merged, merged.theme);
    setFreezeRules(rules); setSnippets(snips);
    notify('Settings, rules, mocks & snippets restored.');
  };
  const handleHardResetOrigin = async () => {
    try {
      await saveAutoBackup(`Hard Reset ${ctx.domain}`);
      await clearOriginData(adapter, ctx.domain, selectedTabId);
      await refreshData(); notify(`Hard reset complete for ${ctx.domain}.`);
    } catch (err) { notify(`Reset error: ${err instanceof Error ? err.message : String(err)}`); }
  };

  const tokenCount = useMemo(
    () => scanForTokens({ cookies, localStorage: localEntries, sessionStorage: sessionEntries, network: networkEntries }).length,
    [cookies, localEntries, sessionEntries, networkEntries],
  );
  const tabDefs = useMemo(() => buildTabDefs(dict, {
    cookies: cookies.length, storage: localEntries.length + sessionEntries.length + idbCount + cacheCount,
    watcher: watcherEvents.length, tokens: tokenCount, vault: profiles.length,
    network: networkEntries.length + wsFrames.length, console: consoleEntries.length,
  }), [dict, cookies.length, localEntries.length, sessionEntries.length, idbCount, cacheCount, watcherEvents.length, tokenCount, profiles.length, networkEntries.length, wsFrames.length, consoleEntries.length]);

  const commands = useMemo(() => buildAppCommands({
    tabDefs, cookies, localEntries, sessionEntries, ctx, theme, locale, maskSecrets, autoRefresh, flowBaseline,
    displayMode, capabilities: adapter.capabilities, changeTab, refreshData: () => refreshData(),
    onJumpToFlowDiff: () => { changeTab('vault'); setJumpToDiffSeq((n) => n + 1); },
    onCaptureBaseline: handleCaptureBaseline, toggleAutoRefresh, toggleMaskSecrets, toggleTheme, toggleLocale,
    onToggleProtectDomain: handleToggleProtectDomain, onToggleAutoAttachDomain: handleToggleAutoAttachDomain,
    hideFabTemporarily, onToggleFabHiddenDomain: displayMode === 'overlay' ? handleToggleFabHiddenDomain : undefined, onHardResetOrigin: handleHardResetOrigin,
    onSearchCookie: (name) => { changeTab('cookies'); setSearchQuery(name); },
    handleCopy, notify,
  }), [tabDefs, cookies, localEntries, sessionEntries, ctx, theme, locale, maskSecrets, autoRefresh, flowBaseline, displayMode, autoAttachDomains, fabHiddenDomains, adapter.capabilities.canHookPage, adapter.capabilities.runtime]);

  const { panelClasses, panelStyle } = computePanelLayout(displayMode, dock, sheetHeightVh, rightDockWidth, winPos);
  const startResize = (dir: ResizeDir) => (e: PointerEvent) =>
    beginWindowResize(dir, e, winPos, setWinPos, (latest) => void persistSettings({ winPos: latest }));

  return (
    <div ref={rootRef} class="copi-root" data-theme={theme}>
      {displayMode === 'overlay' && !open && !fabHidden && (
        <div class="copi-fab-wrap" style={{ left: `${fabPos.x}px`, top: `${fabPos.y}px` }}>
          <button
            type="button" class="copi-fab"
            onPointerDown={(e) => beginFabDrag(e, fabPos, setFabPos, () => { setOpen(true); refreshData(); }, (s) => void persistSettings({ fabPos: s }))}
            title="Open Copi (Cookie Pookie) - Alt+Shift+C"
          >
            <CookieLogoIcon size={28} />
            {cookies.length > 0 && <span class="copi-fab-badge">{cookies.length}</span>}
          </button>
          <button
            type="button" class="copi-fab-close"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); hideFabTemporarily(); }}
            title="Close floating icon (Reload, 3-finger tap, or Alt+Shift+C to reopen)"
            aria-label="Close floating icon"
          >
            <CloseIcon size={11} />
          </button>
        </div>
      )}

      {open && !hiddenForPicker && (
        <div class={panelClasses} style={panelStyle}>
          <AppHeader
            adapter={adapter} displayMode={displayMode} isPopup={isPopup} dock={dock} theme={theme} locale={locale}
            maskSecrets={maskSecrets} autoRefresh={autoRefresh} sheetHeightVh={sheetHeightVh} activeTab={activeTab} tabDefs={tabDefs} updateInfo={updateInfo}
            onSheetDragStart={(e) => beginSheetDrag(e, setSheetHeightVh, setOpen, (vh) => void persistSettings({ sheetHeightVh: vh }))}
            onWindowDragStart={(e) => beginWindowDrag(e, displayMode, dock, winPos, setWinPos, (latest) => void persistSettings({ winPos: latest }))}
            onOpenCommandPalette={() => setCmdOpen(true)} onToggleMaskSecrets={toggleMaskSecrets} onToggleAutoRefresh={toggleAutoRefresh}
            onToggleLocale={toggleLocale} onChangeDock={changeDock} onToggleSheetExpand={toggleSheetExpand}
            onToggleTheme={toggleTheme} onClose={() => setOpen(false)} onChangeTab={changeTab} onNotify={notify}
          />

          <div class="copi-body">
            {activeTab === 'cookies' && (
              <CookieTab
                adapter={adapter} dict={dict} cookies={cookies} domains={domains} selectedDomain={selectedDomain}
                currentDomain={ctx.domain} freezeRules={freezeRules} protectedDomains={protectedDomains}
                pinnedCookies={pinnedCookies} maskSecrets={maskSecrets} searchQuery={searchQuery} onSearchChange={setSearchQuery}
                onDomainChange={(dom) => { setSelectedDomain(dom); refreshData(dom); }} onRefresh={() => refreshData()}
                onToggleFreeze={handleToggleCookieFreeze} onToggleProtectDomain={handleToggleProtectDomain}
                onTogglePinCookie={handleTogglePinCookie} onAutoBackup={saveAutoBackup} onNotify={notify} onCopy={handleCopy}
              />
            )}
            {activeTab === 'storage' && (
              <StorageTab
                adapter={adapter} dict={dict} localEntries={localEntries} sessionEntries={sessionEntries}
                idbCount={idbCount} cacheCount={cacheCount} tabs={tabs} selectedTabId={selectedTabId}
                onSelectTab={(id) => { setSelectedTabId(id); refreshData(undefined, id); }}
                freezeRules={freezeRules} currentDomain={ctx.domain} pinnedStorage={pinnedStorage}
                maskSecrets={maskSecrets} searchQuery={searchQuery} onRefresh={() => refreshData(undefined, selectedTabId, true)}
                onToggleStorageFreeze={handleToggleStorageFreeze} onTogglePinStorage={handleTogglePinStorage}
                onNotify={notify} onCopy={handleCopy}
              />
            )}
            {activeTab === 'watcher' && (
              <WatcherTab dict={dict} events={watcherEvents} rules={freezeRules} canHookPage={adapter.capabilities.canHookPage} onRemoveRule={handleRemoveRule} onToggleRule={handleToggleRule} onFreezeFromEvent={handleFreezeFromEvent} onNotify={notify} onCopy={handleCopy} />
            )}
            {activeTab === 'tokens' && (
              <TokensTab dict={dict} cookies={cookies} localEntries={localEntries} sessionEntries={sessionEntries} networkEntries={networkEntries} maskSecrets={maskSecrets} onCopy={handleCopy} />
            )}
            {activeTab === 'vault' && (
              <VaultTab
                adapter={adapter} dict={dict} profiles={profiles} cookies={cookies} localEntries={localEntries}
                sessionEntries={sessionEntries} currentOrigin={ctx.origin} currentDomain={ctx.domain}
                currentUrl={ctx.url} selectedTabId={selectedTabId} flowBaseline={flowBaseline} jumpToDiffSeq={jumpToDiffSeq}
                onCaptureBaseline={handleCaptureBaseline} onClearBaseline={() => { setFlowBaseline(null); notify('Flow baseline cleared.'); }}
                onRefresh={() => refreshData()} onNotify={notify} onCopy={handleCopy}
              />
            )}
            {activeTab === 'network' && (
              <NetworkTab adapter={adapter} selectedTabId={selectedTabId} dict={dict} entries={networkEntries} wsFrames={wsFrames} mockRules={mockRules} canHookPage={adapter.capabilities.canHookPage} currentUrl={ctx.url} searchQuery={searchQuery} onRefreshCookies={() => refreshData()} onMockRulesChange={handleMockRulesChange} onNotify={notify} onCopy={handleCopy} />
            )}
            {activeTab === 'console' && (
              <ConsoleTab dict={dict} entries={consoleEntries} canHookPage={adapter.capabilities.canHookPage} onCopy={handleCopy} onNotify={notify} />
            )}
            {activeTab === 'tools' && (
              <ToolsTab
                adapter={adapter} dict={dict} canHookPage={adapter.capabilities.canHookPage} currentDomain={ctx.domain}
                snippets={snippets} cookies={cookies} localEntries={localEntries} sessionEntries={sessionEntries}
                networkEntries={networkEntries} consoleEntries={consoleEntries} freezeRules={freezeRules}
                mockRules={mockRules} autoAttachDomains={autoAttachDomains} maskSecrets={maskSecrets} updateInfo={updateInfo} onUpdateInfoChange={setUpdateInfo}
                onSaveSnippets={handleSaveSnippets} onToggleAutoAttachDomain={handleToggleAutoAttachDomain}
                onRestoreBackup={handleRestoreBackup} onHardResetOrigin={handleHardResetOrigin}
                onHidePanelForPicker={setHiddenForPicker} onHideFab={displayMode === 'overlay' ? hideFabTemporarily : undefined}
                fabHiddenDomains={fabHiddenDomains} onToggleFabHiddenDomain={displayMode === 'overlay' ? handleToggleFabHiddenDomain : undefined}
                onNotify={notify} onCopy={handleCopy}
              />
            )}
          </div>

          {displayMode === 'overlay' && dock === 'float' && (
            <>
              <div class="copi-resize-e" onPointerDown={startResize('e')} />
              <div class="copi-resize-w" onPointerDown={startResize('w')} />
              <div class="copi-resize-s" onPointerDown={startResize('s')} />
              <div class="copi-resize-sw" onPointerDown={startResize('sw')} title="Resize panel" />
              <div class="copi-resize-se" onPointerDown={startResize('se')} title="Resize panel" />
            </>
          )}
          {displayMode === 'overlay' && dock === 'right' && (
            <div
              class="copi-dock-right-resizer"
              onPointerDown={(e) => beginRightDockResize(e, rightDockWidth, setRightDockWidth, (w) => void persistSettings({ rightDockWidth: w }))}
              title="Drag to resize dock width"
            />
          )}
        </div>
      )}

      <CommandPalette open={cmdOpen} dict={dict} commands={commands} onClose={() => setCmdOpen(false)} />

      {toast && (
        <div class="copi-toast" role="status">
          <span>{toast.message}</span>
          {toast.undo && (
            <button type="button" class="copi-toast-btn" onClick={() => { const fn = toast.undo!.run; setToast(null); fn(); }}>
              {toast.undo.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
