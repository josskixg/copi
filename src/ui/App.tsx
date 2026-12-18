import type { JSX } from 'preact';
import { useCallback, useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CopiAdapter } from '../adapters/types';
import { sharedConsoleHook } from '../core/console-hook';
import { scanForTokens } from '../core/decoders';
import { exportCookieHeader, exportCurlSnippet } from '../core/formats';
import { getDict } from '../core/i18n';
import { sharedNetworkHook } from '../core/network';
import { runSnippetCode, togglePageUnlocker, unregisterAllServiceWorkers } from '../core/page-utils';
import { sharedWatcher } from '../core/watcher';
import type {
  AppLocale,
  ConsoleEntry,
  CookieItem,
  DomainSummary,
  FreezeRule,
  MockRule,
  NetworkEntry,
  SessionProfile,
  SnippetItem,
  StorageEntry,
  TabTarget,
  WatcherEvent,
  WebSocketFrame,
} from '../types';
import { type CommandItem, CommandPalette } from './components/CommandPalette';
import { ConsoleTab } from './components/ConsoleTab';
import { CookieTab } from './components/CookieTab';
import { NetworkTab } from './components/NetworkTab';
import { StorageTab } from './components/StorageTab';
import { TokensTab } from './components/TokensTab';
import { ToolsTab } from './components/ToolsTab';
import { VaultTab } from './components/VaultTab';
import { WatcherTab } from './components/WatcherTab';
import {
  CloseIcon,
  CollapseSheetIcon,
  CookieLogoIcon,
  DockBottomIcon,
  DockFloatIcon,
  DockRightIcon,
  ExpandSheetIcon,
  ExternalIcon,
  SunMoonIcon,
} from './icons';

export type CopiTabId = 'cookies' | 'storage' | 'watcher' | 'tokens' | 'vault' | 'network' | 'console' | 'tools';
export type DockMode = 'float' | 'bottom' | 'right';

export interface AppProps {
  adapter: CopiAdapter;
  displayMode: 'overlay' | 'full';
  initialOpen?: boolean;
  isPopup?: boolean;
}

interface ToastState {
  message: string;
  undo?: { label: string; run: () => Promise<void> };
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

export function App({ adapter, displayMode, initialOpen = true, isPopup = false }: AppProps): JSX.Element {
  const [open, setOpen] = useState(displayMode === 'full' ? true : initialOpen);
  const [hiddenForPicker, setHiddenForPicker] = useState(false);
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [locale, setLocale] = useState<AppLocale>('en');
  const [dock, setDock] = useState<DockMode>('float');
  const [sheetHeightVh, setSheetHeightVh] = useState<number>(72);
  const [activeTab, setActiveTab] = useState<CopiTabId>('cookies');
  const [searchQuery, setSearchQuery] = useState('');
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  // Context & settings state
  const [ctx, setCtx] = useState({ origin: '', domain: '', url: '' });
  const [domains, setDomains] = useState<DomainSummary[]>([]);
  const [selectedDomain, setSelectedDomain] = useState<string>('');
  const [protectedDomains, setProtectedDomains] = useState<string[]>([]);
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

  // Live hook streams
  const [watcherEvents, setWatcherEvents] = useState<WatcherEvent[]>(() => sharedWatcher.getEvents());
  const [networkEntries, setNetworkEntries] = useState<NetworkEntry[]>(() => sharedNetworkHook.getEntries());
  const [wsFrames, setWsFrames] = useState<WebSocketFrame[]>(() => sharedNetworkHook.getWsFrames());
  const [mockRules, setMockRules] = useState<MockRule[]>(() => sharedNetworkHook.getMockRules());
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>(() => sharedConsoleHook.getEntries());

  const dict = getDict(locale);
  const autoRunDoneRef = useRef(false);

  // Floating window geometry & FAB position
  const [winPos, setWinPos] = useState(() => ({
    x: typeof window !== 'undefined' ? Math.max(16, window.innerWidth - 960) : 40,
    y: 44,
    w: typeof window !== 'undefined' ? Math.min(940, window.innerWidth - 32) : 920,
    h: typeof window !== 'undefined' ? Math.min(600, window.innerHeight - 88) : 580,
  }));
  const [fabPos, setFabPos] = useState(() => ({
    x: typeof window !== 'undefined' ? Math.max(12, window.innerWidth - 68) : 20,
    y: typeof window !== 'undefined' ? Math.max(80, window.innerHeight - 120) : 200,
  }));

  const toastTimer = useRef<number | null>(null);
  const notify = useCallback((message: string, undo?: { label: string; run: () => Promise<void> }) => {
    setToast({ message, undo });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 6000 : 2500);
  }, []);

  const handleCopy = useCallback(
    async (text: string, label = 'Copied to clipboard') => {
      const ok = await copyTextSafe(text);
      notify(ok ? label : 'Failed to copy to clipboard.');
    },
    [notify],
  );

  const refreshIdbAndCacheCounts = useCallback(
    async (tabId?: number) => {
      try {
        const [idbList, cacheList] = await Promise.all([
          adapter.listIndexedDbs(tabId).catch(() => []),
          adapter.listCacheBuckets(tabId).catch(() => []),
        ]);
        setIdbCount(idbList.length);
        setCacheCount(cacheList.length);
      } catch {
        // Ignore unreachable tab
      }
    },
    [adapter],
  );

  const refreshData = useCallback(
    async (overrideDomain?: string, overrideTabId?: number, includeHeavy = false) => {
      try {
        const targetTab = overrideTabId ?? selectedTabId;
        const [contextInfo, domList, tabList, profList, rulesList, snipList] = await Promise.all([
          adapter.getCurrentContext(targetTab),
          adapter.listDomains(),
          adapter.listTabs(),
          adapter.listProfiles(),
          adapter.getFreezeRules(),
          adapter.listSnippets(),
        ]);

        setCtx(contextInfo);
        setDomains(domList);
        setTabs(tabList);
        setProfiles(profList);
        setFreezeRules(rulesList);
        setSnippets(snipList);

        // Auto-run matching snippets once on page overlay load
        if (adapter.capabilities.canHookPage && !autoRunDoneRef.current && contextInfo.domain) {
          autoRunDoneRef.current = true;
          const host = contextInfo.domain.toLowerCase();
          for (const s of snipList) {
            if (s.autoRunDomain && (host === s.autoRunDomain || host.endsWith(`.${s.autoRunDomain}`))) {
              runSnippetCode(s.code);
            }
          }
        }

        let effectiveDomain = overrideDomain ?? selectedDomain;
        if (!effectiveDomain) {
          if (adapter.capabilities.canCrossOriginCookies) {
            const matchCur = domList.find(
              (d) => d.domain === contextInfo.domain || contextInfo.domain.endsWith(`.${d.domain}`),
            );
            effectiveDomain = matchCur ? matchCur.domain : domList[0]?.domain ?? '*';
          } else {
            effectiveDomain = contextInfo.domain;
          }
          setSelectedDomain(effectiveDomain);
        }

        let effectiveTab = targetTab;
        if (effectiveTab === undefined && adapter.capabilities.canCrossTabStorage && tabList.length > 0) {
          const active = tabList.find((t) => t.active) ?? tabList[0];
          effectiveTab = active.id;
          setSelectedTabId(effectiveTab);
        }

        const [cookieList, locList, sesList] = await Promise.all([
          adapter.getCookies(effectiveDomain),
          adapter.getStorage('localStorage', effectiveTab).catch(() => [] as StorageEntry[]),
          adapter.getStorage('sessionStorage', effectiveTab).catch(() => [] as StorageEntry[]),
        ]);

        setCookies(cookieList);
        setLocalEntries(locList);
        setSessionEntries(sesList);
        if (includeHeavy) {
          void refreshIdbAndCacheCounts(effectiveTab);
        }
      } catch (err) {
        notify(`Refresh error: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [adapter, selectedDomain, selectedTabId, notify, refreshIdbAndCacheCounts],
  );

  // Initial settings + data load (include initial IDB/Cache count once)
  useEffect(() => {
    adapter
      .getSettings()
      .then((s) => {
        setTheme(s.theme);
        setLocale(s.locale ?? 'en');
        setProtectedDomains(s.protectedDomains ?? []);
      })
      .catch(() => {});
    refreshData(undefined, undefined, true);
  }, []);

  // Subscribe to Watcher, Network (HTTP + WS + Mocks) & Console hooks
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
    const unsubCon = sharedConsoleHook.subscribe(() => {
      setConsoleEntries([...sharedConsoleHook.getEntries()]);
    });
    return () => {
      unsubWatch();
      unsubNet();
      unsubCon();
    };
  }, []);

  const rootRef = useRef<HTMLDivElement | null>(null);

  // Global keyboard shortcuts (Alt+Shift+C toggle overlay, Ctrl/Cmd+K Command Palette)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.code === 'KeyC' && displayMode === 'overlay') {
        e.preventDefault();
        setOpen((v) => !v);
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (!open) return;
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [displayMode, open]);

  useEffect(() => {
    const onToggle = () => {
      if (displayMode === 'overlay') {
        setOpen((v) => {
          const next = !v;
          if (next) refreshData();
          return next;
        });
      }
    };
    window.addEventListener('copi:toggle-panel', onToggle);
    return () => window.removeEventListener('copi:toggle-panel', onToggle);
  }, [displayMode, refreshData]);

  const toggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    try {
      const s = await adapter.getSettings();
      await adapter.saveSettings({ ...s, theme: next });
    } catch {
      // ignore
    }
  };

  const toggleLocale = async () => {
    const next: AppLocale = locale === 'en' ? 'id' : 'en';
    setLocale(next);
    try {
      const s = await adapter.getSettings();
      await adapter.saveSettings({ ...s, locale: next });
    } catch {
      // ignore
    }
    notify(next === 'id' ? 'Bahasa: Indonesia' : 'Language: English');
  };

  const handleToggleProtectDomain = async (domain: string) => {
    const clean = domain.replace(/^\./, '').toLowerCase();
    if (!clean || clean === '*') return;
    const exists = protectedDomains.some((p) => p.toLowerCase() === clean);
    const next = exists
      ? protectedDomains.filter((p) => p.toLowerCase() !== clean)
      : [...protectedDomains, clean];
    setProtectedDomains(next);
    try {
      const s = await adapter.getSettings();
      await adapter.saveSettings({ ...s, protectedDomains: next });
    } catch {
      // ignore
    }
    notify(exists ? `Unprotected "${clean}".` : `Protected "${clean}".`);
  };

  const handleSaveSnippets = async (next: SnippetItem[]) => {
    setSnippets(next);
    await adapter.saveSnippets(next);
  };

  const handleToggleCookieFreeze = async (cookie: CookieItem) => {
    const updated = sharedWatcher.toggleFreeze('cookie', cookie.name, cookie.value, cookie.domain);
    const all = sharedWatcher.getRules();
    await adapter.saveFreezeRules(all);
    setFreezeRules([...all]);
    notify(updated.enabled ? `Frozen "${cookie.name}".` : `Unfrozen "${cookie.name}".`);
  };

  const handleToggleStorageFreeze = async (target: 'localStorage' | 'sessionStorage', entry: StorageEntry) => {
    const updated = sharedWatcher.toggleFreeze(target, entry.key, entry.value, ctx.domain);
    const all = sharedWatcher.getRules();
    await adapter.saveFreezeRules(all);
    setFreezeRules([...all]);
    notify(updated.enabled ? `Frozen ${target}["${entry.key}"].` : `Unfrozen "${entry.key}".`);
  };

  const handleFreezeFromEvent = async (ev: WatcherEvent) => {
    const updated = sharedWatcher.toggleFreeze(ev.target, ev.key, ev.after ?? ev.before, ctx.domain);
    const all = sharedWatcher.getRules();
    await adapter.saveFreezeRules(all);
    setFreezeRules([...all]);
    notify(updated.enabled ? `Frozen ${ev.target}["${ev.key}"].` : `Unfrozen "${ev.key}".`);
  };

  const handleRemoveRule = async (id: string) => {
    sharedWatcher.removeRule(id);
    const all = sharedWatcher.getRules();
    await adapter.saveFreezeRules(all);
    setFreezeRules([...all]);
    notify('Freeze rule removed.');
  };

  const handleToggleRule = async (id: string) => {
    const next = freezeRules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
    await adapter.saveFreezeRules(next);
    setFreezeRules(next);
  };

  const handleHardResetOrigin = async () => {
    try {
      await adapter.clearCookies(ctx.domain);
      await adapter.clearStorage('localStorage', selectedTabId);
      await adapter.clearStorage('sessionStorage', selectedTabId);
      const dbs = await adapter.listIndexedDbs(selectedTabId).catch(() => []);
      for (const db of dbs) await adapter.deleteIndexedDbDatabase(db.name, selectedTabId).catch(() => {});
      const buckets = await adapter.listCacheBuckets(selectedTabId).catch(() => []);
      for (const b of buckets) await adapter.deleteCacheBucket(b.name, selectedTabId).catch(() => {});
      if (adapter.capabilities.canHookPage) {
        await unregisterAllServiceWorkers().catch(() => {});
      }
      await refreshData();
      notify(`Hard reset complete for ${ctx.domain}.`);
    } catch (err) {
      notify(`Reset error: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  // Dragging FAB with edge-snap
  const startFabDrag = (e: PointerEvent) => {
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = fabPos.x;
    const origY = fabPos.y;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) moved = true;
      setFabPos({
        x: Math.max(8, Math.min(window.innerWidth - 60, origX + dx)),
        y: Math.max(8, Math.min(window.innerHeight - 60, origY + dy)),
      });
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (!moved) {
        setOpen(true);
        refreshData();
      } else {
        const snapRight = ev.clientX > window.innerWidth / 2;
        setFabPos((pos) => ({ x: snapRight ? window.innerWidth - 64 : 10, y: pos.y }));
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Dragging bottom-sheet handle on mobile (Via Browser) or Dock Bottom mode
  const startSheetDrag = (e: PointerEvent) => {
    e.preventDefault();
    const startY = e.clientY;
    let moved = false;

    const onMove = (ev: PointerEvent) => {
      if (Math.abs(ev.clientY - startY) > 6) moved = true;
      const vh = window.innerHeight || 1;
      const nextPct = Math.round(((vh - ev.clientY) / vh) * 100);
      if (nextPct < 20) {
        setSheetHeightVh(20);
        return;
      }
      setSheetHeightVh(Math.max(28, Math.min(96, nextPct)));
    };

    const onCancel = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onCancel);
      if (!moved) {
        // Quick tap on handle cycles between half (48vh) and expanded (94vh)
        setSheetHeightVh((h) => (h >= 86 ? 48 : 94));
        return;
      }
      const vh = window.innerHeight || 1;
      const finalPct = Math.round(((vh - ev.clientY) / vh) * 100);
      if (finalPct < 20) {
        setOpen(false);
        setSheetHeightVh(72);
      }
    };

    try {
      (e.currentTarget as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
    } catch {
      // Ignore WebViews that reject pointer capture on synthetic events
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onCancel);
  };

  const toggleSheetExpand = () => {
    setSheetHeightVh((h) => (h >= 86 ? 48 : 95));
  };

  const startWindowDrag = (e: PointerEvent) => {
    if (displayMode === 'full' || dock !== 'float' || window.innerWidth <= 720) return;
    if ((e.target as HTMLElement).closest('button, select, input')) return;
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...winPos };

    const onMove = (ev: PointerEvent) => {
      setWinPos({
        ...orig,
        x: Math.max(0, Math.min(window.innerWidth - 160, orig.x + (ev.clientX - startX))),
        y: Math.max(0, Math.min(window.innerHeight - 60, orig.y + (ev.clientY - startY))),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const startResize = (e: PointerEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const startY = e.clientY;
    const orig = { ...winPos };

    const onMove = (ev: PointerEvent) => {
      setWinPos({
        ...orig,
        w: Math.max(420, Math.min(window.innerWidth - orig.x, orig.w + (ev.clientX - startX))),
        h: Math.max(300, Math.min(window.innerHeight - orig.y, orig.h + (ev.clientY - startY))),
      });
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const tokenCount = useMemo(
    () =>
      scanForTokens({
        cookies,
        localStorage: localEntries,
        sessionStorage: sessionEntries,
        network: networkEntries,
      }).length,
    [cookies, localEntries, sessionEntries, networkEntries],
  );

  const tabDefs = useMemo<Array<{ id: CopiTabId; label: string; count?: number }>>(
    () => [
      { id: 'cookies', label: dict.tabCookies, count: cookies.length },
      { id: 'storage', label: dict.tabStorage, count: localEntries.length + sessionEntries.length + idbCount + cacheCount },
      { id: 'watcher', label: dict.tabWatcher, count: watcherEvents.length },
      { id: 'tokens', label: dict.tabTokens, count: tokenCount },
      { id: 'vault', label: dict.tabVault, count: profiles.length },
      { id: 'network', label: dict.tabNetwork, count: networkEntries.length + wsFrames.length },
      { id: 'console', label: dict.tabConsole, count: consoleEntries.length },
      { id: 'tools', label: dict.tabTools },
    ],
    [
      dict,
      cookies.length,
      localEntries.length,
      sessionEntries.length,
      idbCount,
      cacheCount,
      watcherEvents.length,
      tokenCount,
      profiles.length,
      networkEntries.length,
      wsFrames.length,
      consoleEntries.length,
    ],
  );

  const commands = useMemo<CommandItem[]>(() => {
    const list: CommandItem[] = tabDefs.map((t) => ({
      id: `nav-${t.id}`,
      group: 'Tab',
      label: `Open ${t.label}`,
      run: () => setActiveTab(t.id),
    }));
    list.push(
      { id: 'act-refresh', group: 'Action', label: 'Refresh cookies & storage', run: () => refreshData() },
      { id: 'act-copy-hdr', group: 'Export', label: 'Copy Cookie: header', run: () => handleCopy(exportCookieHeader(cookies), 'Cookie header copied') },
      { id: 'act-copy-curl', group: 'Export', label: 'Copy cURL snippet', run: () => handleCopy(exportCurlSnippet(cookies, ctx.url), 'cURL copied') },
      { id: 'act-theme', group: 'View', label: `Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`, run: () => toggleTheme() },
      { id: 'act-lang', group: 'View', label: `Switch language to ${locale === 'en' ? 'Bahasa Indonesia' : 'English'}`, run: () => toggleLocale() },
      { id: 'act-protect', group: 'Safety', label: `Toggle protection for ${ctx.domain}`, run: () => handleToggleProtectDomain(ctx.domain) },
    );
    if (adapter.capabilities.canHookPage) {
      list.push({
        id: 'act-unlock',
        group: 'Tools',
        label: 'Toggle Copy & Right-Click Unlocker',
        run: () => {
          const on = togglePageUnlocker();
          notify(on ? 'Copy & right-click unlocked.' : 'Unlocker disabled.');
        },
      });
    }
    list.push({
      id: 'act-reset',
      group: 'Danger',
      label: `Hard Reset Origin (${ctx.domain})`,
      run: () => {
        if (confirm(`Hard reset ALL data for ${ctx.domain}?`)) handleHardResetOrigin();
      },
    });
    for (const c of cookies.slice(0, 12)) {
      list.push({
        id: `ck-${c.domain}-${c.name}`,
        group: 'Cookie',
        label: `${c.name}`,
        hint: c.domain,
        run: () => {
          setActiveTab('cookies');
          setSearchQuery(c.name);
        },
      });
    }
    return list;
  }, [tabDefs, cookies, ctx, theme, locale, adapter.capabilities.canHookPage]);

  const panelClasses = [
    'copi-panel',
    displayMode === 'full' ? 'mode-full' : '',
    displayMode === 'overlay' && dock === 'bottom' ? 'dock-bottom' : '',
    displayMode === 'overlay' && dock === 'right' ? 'dock-right' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const panelStyle: JSX.CSSProperties | undefined =
    displayMode === 'full'
      ? undefined
      : dock === 'bottom'
        ? ({
            height: `${sheetHeightVh}vh`,
            '--copi-sheet-h': `${sheetHeightVh}vh`,
            '--copi-sheet-hd': `${sheetHeightVh}dvh`,
          } as JSX.CSSProperties)
        : dock === 'right'
          ? ({
              width: '580px',
              '--copi-sheet-h': `${sheetHeightVh}vh`,
              '--copi-sheet-hd': `${sheetHeightVh}dvh`,
            } as JSX.CSSProperties)
          : ({
              left: `${winPos.x}px`,
              top: `${winPos.y}px`,
              width: `${winPos.w}px`,
              height: `${winPos.h}px`,
              '--copi-sheet-h': `${sheetHeightVh}vh`,
              '--copi-sheet-hd': `${sheetHeightVh}dvh`,
            } as JSX.CSSProperties);

  const showPanel = open && !hiddenForPicker;

  return (
    <div ref={rootRef} class="copi-root" data-theme={theme}>
      {displayMode === 'overlay' && !open && (
        <button
          type="button"
          class="copi-fab"
          style={{ left: `${fabPos.x}px`, top: `${fabPos.y}px` }}
          onPointerDown={startFabDrag}
          title="Open Copi (Cookie Pookie) — Alt+Shift+C"
        >
          <CookieLogoIcon size={28} />
          {cookies.length > 0 && <span class="copi-fab-badge">{cookies.length}</span>}
        </button>
      )}

      {showPanel && (
        <div class={panelClasses} style={panelStyle}>
          {displayMode === 'overlay' && (
            <div
              class="copi-sheet-handle-bar"
              onPointerDown={startSheetDrag}
              title="Drag to resize · Tap to toggle half/full"
              role="separator"
              aria-orientation="horizontal"
              aria-label="Resize bottom sheet"
            >
              <div class="copi-sheet-handle" aria-hidden="true" />
            </div>
          )}
          <div
            class={`copi-header ${displayMode === 'overlay' && dock === 'float' ? 'draggable' : ''}`}
            onPointerDown={startWindowDrag}
          >
            <div class="copi-brand">
              <CookieLogoIcon size={22} />
              <span class="copi-brand-title">Copi</span>
              <span
                class={`copi-cap-pill ${adapter.capabilities.canReadHttpOnly ? 'god' : ''}`}
                title={adapter.capabilities.label}
              >
                {adapter.capabilities.canReadHttpOnly ? 'GOD MODE' : adapter.capabilities.runtime.toUpperCase()}
              </span>
            </div>

            <div class="copi-header-spacer" />

            <button
              type="button"
              class="copi-icon-btn"
              onClick={() => setCmdOpen(true)}
              title="Command Palette (Ctrl+K)"
              aria-label="Open Command Palette"
            >
              Ctrl+K
            </button>

            <button
              type="button"
              class="copi-icon-btn"
              onClick={toggleLocale}
              title="Toggle language (EN / ID)"
              aria-label="Toggle language"
            >
              {locale.toUpperCase()}
            </button>

            {isPopup && adapter.togglePageOverlay && (
              <button
                type="button"
                class="copi-icon-btn active"
                onClick={() => adapter.togglePageOverlay!().catch((e) => notify(String(e)))}
                title="Toggle In-Page Floating Overlay"
              >
                Overlay
              </button>
            )}

            {adapter.openDashboard && (
              <button
                type="button"
                class="copi-icon-btn"
                onClick={() => adapter.openDashboard!()}
                title="Open Full-Page Cross-Origin Dashboard"
              >
                <ExternalIcon /> Full Tab
              </button>
            )}

            {displayMode === 'overlay' && (
              <div class="copi-segmented" role="group" aria-label="Panel dock position">
                <button
                  type="button"
                  class={`copi-seg-btn ${dock === 'float' ? 'active' : ''}`}
                  onClick={() => setDock('float')}
                  title="Floating Window"
                  aria-label="Floating Window"
                  aria-pressed={dock === 'float'}
                >
                  <DockFloatIcon />
                </button>
                <button
                  type="button"
                  class={`copi-seg-btn ${dock === 'bottom' ? 'active' : ''}`}
                  onClick={() => setDock('bottom')}
                  title="Dock Bottom"
                  aria-label="Dock Bottom"
                  aria-pressed={dock === 'bottom'}
                >
                  <DockBottomIcon />
                </button>
                <button
                  type="button"
                  class={`copi-seg-btn ${dock === 'right' ? 'active' : ''}`}
                  onClick={() => setDock('right')}
                  title="Dock Right"
                  aria-label="Dock Right"
                  aria-pressed={dock === 'right'}
                >
                  <DockRightIcon />
                </button>
              </div>
            )}

            {displayMode === 'overlay' && (
              <button
                type="button"
                class="copi-icon-btn copi-mobile-size-btn"
                onClick={toggleSheetExpand}
                title={sheetHeightVh >= 86 ? 'Shrink panel (48vh)' : 'Expand panel (95vh)'}
                aria-label={sheetHeightVh >= 86 ? 'Shrink panel' : 'Expand panel'}
              >
                {sheetHeightVh >= 86 ? <CollapseSheetIcon /> : <ExpandSheetIcon />}
              </button>
            )}

            <button
              type="button"
              class="copi-icon-btn"
              onClick={toggleTheme}
              title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`}
              aria-label={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`}
            >
              <SunMoonIcon dark={theme === 'dark'} />
            </button>

            {displayMode === 'overlay' && (
              <button
                type="button"
                class="copi-icon-btn"
                onClick={() => setOpen(false)}
                title="Minimize to floating button (Alt+Shift+C)"
                aria-label="Minimize panel"
              >
                <CloseIcon />
              </button>
            )}
          </div>

          <div class="copi-tabs">
            {tabDefs.map((t) => (
              <button
                key={t.id}
                type="button"
                class={`copi-tab ${activeTab === t.id ? 'active' : ''}`}
                onClick={() => setActiveTab(t.id)}
              >
                <span>{t.label}</span>
                {t.count !== undefined && <span class="copi-tab-count">{t.count}</span>}
              </button>
            ))}
          </div>

          <div class="copi-body">
            {activeTab === 'cookies' && (
              <CookieTab
                adapter={adapter}
                dict={dict}
                cookies={cookies}
                domains={domains}
                selectedDomain={selectedDomain}
                currentDomain={ctx.domain}
                freezeRules={freezeRules}
                protectedDomains={protectedDomains}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onDomainChange={(dom) => {
                  setSelectedDomain(dom);
                  refreshData(dom);
                }}
                onRefresh={() => refreshData()}
                onToggleFreeze={handleToggleCookieFreeze}
                onToggleProtectDomain={handleToggleProtectDomain}
                onNotify={notify}
                onCopy={handleCopy}
              />
            )}

            {activeTab === 'storage' && (
              <StorageTab
                adapter={adapter}
                dict={dict}
                localEntries={localEntries}
                sessionEntries={sessionEntries}
                idbCount={idbCount}
                cacheCount={cacheCount}
                tabs={tabs}
                selectedTabId={selectedTabId}
                onSelectTab={(id) => {
                  setSelectedTabId(id);
                  refreshData(undefined, id);
                }}
                freezeRules={freezeRules}
                searchQuery={searchQuery}
                onRefresh={() => refreshData(undefined, selectedTabId, true)}
                onToggleStorageFreeze={handleToggleStorageFreeze}
                onNotify={notify}
                onCopy={handleCopy}
              />
            )}

            {activeTab === 'watcher' && (
              <WatcherTab
                dict={dict}
                events={watcherEvents}
                rules={freezeRules}
                canHookPage={adapter.capabilities.canHookPage}
                onRemoveRule={handleRemoveRule}
                onToggleRule={handleToggleRule}
                onFreezeFromEvent={handleFreezeFromEvent}
                onNotify={notify}
                onCopy={handleCopy}
              />
            )}

            {activeTab === 'tokens' && (
              <TokensTab
                dict={dict}
                cookies={cookies}
                localEntries={localEntries}
                sessionEntries={sessionEntries}
                networkEntries={networkEntries}
                onCopy={handleCopy}
              />
            )}

            {activeTab === 'vault' && (
              <VaultTab
                adapter={adapter}
                dict={dict}
                profiles={profiles}
                cookies={cookies}
                localEntries={localEntries}
                sessionEntries={sessionEntries}
                currentOrigin={ctx.origin}
                currentDomain={ctx.domain}
                currentUrl={ctx.url}
                selectedTabId={selectedTabId}
                onRefresh={() => refreshData()}
                onNotify={notify}
                onCopy={handleCopy}
              />
            )}

            {activeTab === 'network' && (
              <NetworkTab
                dict={dict}
                entries={networkEntries}
                wsFrames={wsFrames}
                mockRules={mockRules}
                canHookPage={adapter.capabilities.canHookPage}
                searchQuery={searchQuery}
                onNotify={notify}
                onCopy={handleCopy}
              />
            )}

            {activeTab === 'console' && (
              <ConsoleTab
                dict={dict}
                entries={consoleEntries}
                canHookPage={adapter.capabilities.canHookPage}
              />
            )}

            {activeTab === 'tools' && (
              <ToolsTab
                adapter={adapter}
                dict={dict}
                canHookPage={adapter.capabilities.canHookPage}
                currentDomain={ctx.domain}
                snippets={snippets}
                onSaveSnippets={handleSaveSnippets}
                onHardResetOrigin={handleHardResetOrigin}
                onHidePanelForPicker={setHiddenForPicker}
                onNotify={notify}
                onCopy={handleCopy}
              />
            )}
          </div>

          {displayMode === 'overlay' && dock === 'float' && (
            <div class="copi-resize-se" onPointerDown={startResize} title="Resize panel" />
          )}
        </div>
      )}

      <CommandPalette open={cmdOpen} dict={dict} commands={commands} onClose={() => setCmdOpen(false)} />

      {toast && (
        <div class="copi-toast" role="status">
          <span>{toast.message}</span>
          {toast.undo && (
            <button
              type="button"
              class="copi-toast-btn"
              onClick={() => {
                const fn = toast.undo!.run;
                setToast(null);
                fn();
              }}
            >
              {toast.undo.label}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
