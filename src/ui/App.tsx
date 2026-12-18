import type { JSX } from 'preact';
import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { CopiAdapter } from '../adapters/types';
import { sharedConsoleHook } from '../core/console-hook';
import { scanForTokens } from '../core/decoders';
import { sharedNetworkHook } from '../core/network';
import { sharedWatcher } from '../core/watcher';
import type {
  ConsoleEntry,
  CookieItem,
  DomainSummary,
  FreezeRule,
  NetworkEntry,
  SessionProfile,
  StorageEntry,
  TabTarget,
  WatcherEvent,
} from '../types';
import { ConsoleTab } from './components/ConsoleTab';
import { CookieTab } from './components/CookieTab';
import { NetworkTab } from './components/NetworkTab';
import { StorageTab } from './components/StorageTab';
import { TokensTab } from './components/TokensTab';
import { VaultTab } from './components/VaultTab';
import { WatcherTab } from './components/WatcherTab';
import { CloseIcon, CookieLogoIcon, ExternalIcon, SunMoonIcon } from './icons';

export type CopiTabId = 'cookies' | 'storage' | 'watcher' | 'tokens' | 'vault' | 'network' | 'console';
export type DockMode = 'float' | 'bottom' | 'right';

export interface AppProps {
  adapter: CopiAdapter;
  displayMode: 'overlay' | 'full';
  initialOpen?: boolean;
  isPopup?: boolean;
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
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [dock, setDock] = useState<DockMode>('float');
  const [activeTab, setActiveTab] = useState<CopiTabId>('cookies');
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  // Context & data state
  const [ctx, setCtx] = useState({ origin: '', domain: '', url: '' });
  const [domains, setDomains] = useState<DomainSummary[]>([]);
  const [selectedDomain, setSelectedDomain] = useState<string>('');
  const [tabs, setTabs] = useState<TabTarget[]>([]);
  const [selectedTabId, setSelectedTabId] = useState<number | undefined>(undefined);

  const [cookies, setCookies] = useState<CookieItem[]>([]);
  const [localEntries, setLocalEntries] = useState<StorageEntry[]>([]);
  const [sessionEntries, setSessionEntries] = useState<StorageEntry[]>([]);
  const [profiles, setProfiles] = useState<SessionProfile[]>([]);
  const [freezeRules, setFreezeRules] = useState<FreezeRule[]>([]);

  // Live hook streams
  const [watcherEvents, setWatcherEvents] = useState<WatcherEvent[]>(() => sharedWatcher.getEvents());
  const [networkEntries, setNetworkEntries] = useState<NetworkEntry[]>(() => sharedNetworkHook.getEntries());
  const [consoleEntries, setConsoleEntries] = useState<ConsoleEntry[]>(() => sharedConsoleHook.getEntries());

  // Floating window geometry & FAB position
  const [winPos, setWinPos] = useState(() => ({
    x: typeof window !== 'undefined' ? Math.max(16, window.innerWidth - 900) : 40,
    y: 48,
    w: typeof window !== 'undefined' ? Math.min(880, window.innerWidth - 32) : 860,
    h: typeof window !== 'undefined' ? Math.min(580, window.innerHeight - 96) : 560,
  }));
  const [fabPos, setFabPos] = useState(() => ({
    x: typeof window !== 'undefined' ? Math.max(12, window.innerWidth - 64) : 20,
    y: typeof window !== 'undefined' ? Math.max(80, window.innerHeight - 120) : 200,
  }));

  const toastTimer = useRef<number | null>(null);
  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  const handleCopy = useCallback(
    async (text: string, label = 'Disalin ke clipboard') => {
      const ok = await copyTextSafe(text);
      notify(ok ? label : 'Gagal menyalin ke clipboard.');
    },
    [notify],
  );

  const refreshData = useCallback(
    async (overrideDomain?: string, overrideTabId?: number) => {
      try {
        const targetTab = overrideTabId ?? selectedTabId;
        const [contextInfo, domList, tabList, profList, rulesList] = await Promise.all([
          adapter.getCurrentContext(targetTab),
          adapter.listDomains(),
          adapter.listTabs(),
          adapter.listProfiles(),
          adapter.getFreezeRules(),
        ]);

        setCtx(contextInfo);
        setDomains(domList);
        setTabs(tabList);
        setProfiles(profList);
        setFreezeRules(rulesList);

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
      } catch (err) {
        notify(`Refresh error: ${err instanceof Error ? err.message : String(err)}`);
      }
    },
    [adapter, selectedDomain, selectedTabId, notify],
  );

  // Initial settings + data load
  useEffect(() => {
    adapter
      .getSettings()
      .then((s) => setTheme(s.theme))
      .catch(() => {});
    refreshData();
  }, []);

  // Subscribe to Watcher, Network & Console hooks
  useEffect(() => {
    const unsubWatch = sharedWatcher.subscribe(() => {
      setWatcherEvents([...sharedWatcher.getEvents()]);
      setFreezeRules([...sharedWatcher.getRules()]);
    });
    const unsubNet = sharedNetworkHook.subscribe(() => {
      setNetworkEntries([...sharedNetworkHook.getEntries()]);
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

  // Global keyboard shortcuts (Alt+Shift+C toggle overlay, Ctrl/Cmd+K focus search)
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
        if (activeTab !== 'cookies') setActiveTab('cookies');
        setTimeout(() => {
          const input = rootRef.current?.querySelector<HTMLInputElement>('.copi-search');
          input?.focus();
          input?.select();
        }, 0);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [displayMode, open, activeTab]);

  // Listen to custom toggle event from mount controller / extension background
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

  const handleToggleCookieFreeze = async (cookie: CookieItem) => {
    const updated = sharedWatcher.toggleFreeze('cookie', cookie.name, cookie.value, cookie.domain);
    const all = sharedWatcher.getRules();
    await adapter.saveFreezeRules(all);
    setFreezeRules([...all]);
    notify(updated.enabled ? `Cookie "${cookie.name}" di-Freeze.` : `Freeze "${cookie.name}" dilepas.`);
  };

  const handleToggleStorageFreeze = async (
    target: 'localStorage' | 'sessionStorage',
    entry: StorageEntry,
  ) => {
    const updated = sharedWatcher.toggleFreeze(target, entry.key, entry.value, ctx.domain);
    const all = sharedWatcher.getRules();
    await adapter.saveFreezeRules(all);
    setFreezeRules([...all]);
    notify(updated.enabled ? `${target}["${entry.key}"] di-Freeze.` : `Freeze "${entry.key}" dilepas.`);
  };

  const handleRemoveRule = async (id: string) => {
    sharedWatcher.removeRule(id);
    const all = sharedWatcher.getRules();
    await adapter.saveFreezeRules(all);
    setFreezeRules([...all]);
    notify('Freeze rule dihapus.');
  };

  const handleToggleRule = async (id: string) => {
    const next = freezeRules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r));
    await adapter.saveFreezeRules(next);
    setFreezeRules(next);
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
        x: Math.max(8, Math.min(window.innerWidth - 56, origX + dx)),
        y: Math.max(8, Math.min(window.innerHeight - 56, origY + dy)),
      });
    };

    const onUp = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      if (!moved) {
        setOpen(true);
        refreshData();
      } else {
        // Snap horizontally to nearest edge
        const snapRight = ev.clientX > window.innerWidth / 2;
        setFabPos((pos) => ({
          x: snapRight ? window.innerWidth - 58 : 10,
          y: pos.y,
        }));
      }
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  // Dragging desktop floating panel header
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

  // Resizing desktop floating panel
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

  const tokenCount = scanForTokens({
    cookies,
    localStorage: localEntries,
    sessionStorage: sessionEntries,
    network: networkEntries,
  }).length;

  const tabDefs: Array<{ id: CopiTabId; label: string; count?: number }> = [
    { id: 'cookies', label: 'Cookies', count: cookies.length },
    { id: 'storage', label: 'Storage', count: localEntries.length + sessionEntries.length },
    { id: 'watcher', label: 'Watcher', count: watcherEvents.length },
    { id: 'tokens', label: 'Tokens', count: tokenCount },
    { id: 'vault', label: 'Vault', count: profiles.length },
    { id: 'network', label: 'Network', count: networkEntries.length },
    { id: 'console', label: 'Console', count: consoleEntries.length },
  ];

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
        ? { height: '52vh' }
        : dock === 'right'
          ? { width: '560px' }
          : { left: `${winPos.x}px`, top: `${winPos.y}px`, width: `${winPos.w}px`, height: `${winPos.h}px` };

  return (
    <div ref={rootRef} class="copi-root" data-theme={theme}>
      {displayMode === 'overlay' && !open && (
        <button
          type="button"
          class="copi-fab"
          style={{ left: `${fabPos.x}px`, top: `${fabPos.y}px` }}
          onPointerDown={startFabDrag}
          title="Buka Copi (Cookie Pookie) — Alt+Shift+C"
        >
          <CookieLogoIcon size={24} />
          {cookies.length > 0 && <span class="copi-fab-badge">{cookies.length}</span>}
        </button>
      )}

      {open && (
        <div class={panelClasses} style={panelStyle}>
          <div
            class={`copi-header ${displayMode === 'overlay' && dock === 'float' ? 'draggable' : ''}`}
            onPointerDown={startWindowDrag}
          >
            <div class="copi-brand">
              <CookieLogoIcon size={20} />
              <span class="copi-brand-title">Copi</span>
              <span
                class={`copi-cap-pill ${adapter.capabilities.canReadHttpOnly ? 'god' : ''}`}
                title={adapter.capabilities.label}
              >
                {adapter.capabilities.canReadHttpOnly ? 'GOD MODE' : adapter.capabilities.runtime.toUpperCase()}
              </span>
            </div>

            <div class="copi-header-spacer" />

            {isPopup && adapter.togglePageOverlay && (
              <button
                type="button"
                class="copi-icon-btn active"
                onClick={() => adapter.togglePageOverlay!().catch((e) => notify(String(e)))}
                title="Munculkan / sembunyikan Floating Overlay Copi di halaman web aktif"
              >
                Overlay
              </button>
            )}

            {adapter.openDashboard && (
              <button
                type="button"
                class="copi-icon-btn"
                onClick={() => adapter.openDashboard!()}
                title="Buka Full-Page Cross-Origin Dashboard di tab baru"
              >
                <ExternalIcon /> Full Tab
              </button>
            )}

            {displayMode === 'overlay' && (
              <>
                <button
                  type="button"
                  class={`copi-icon-btn ${dock === 'float' ? 'active' : ''}`}
                  onClick={() => setDock('float')}
                  title="Floating Window"
                >
                  Float
                </button>
                <button
                  type="button"
                  class={`copi-icon-btn ${dock === 'bottom' ? 'active' : ''}`}
                  onClick={() => setDock('bottom')}
                  title="Dock Bottom"
                >
                  Bottom
                </button>
                <button
                  type="button"
                  class={`copi-icon-btn ${dock === 'right' ? 'active' : ''}`}
                  onClick={() => setDock('right')}
                  title="Dock Right"
                >
                  Right
                </button>
              </>
            )}

            <button
              type="button"
              class="copi-icon-btn"
              onClick={toggleTheme}
              title={`Ganti ke ${theme === 'dark' ? 'Light' : 'Dark'} theme`}
            >
              <SunMoonIcon dark={theme === 'dark'} />
            </button>

            {displayMode === 'overlay' && (
              <button
                type="button"
                class="copi-icon-btn"
                onClick={() => setOpen(false)}
                title="Minimize ke tombol mengambang (Alt+Shift+C)"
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
                cookies={cookies}
                domains={domains}
                selectedDomain={selectedDomain}
                currentDomain={ctx.domain}
                freezeRules={freezeRules}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                onDomainChange={(dom) => {
                  setSelectedDomain(dom);
                  refreshData(dom);
                }}
                onRefresh={() => refreshData()}
                onToggleFreeze={handleToggleCookieFreeze}
                onNotify={notify}
                onCopy={handleCopy}
              />
            )}

            {activeTab === 'storage' && (
              <StorageTab
                adapter={adapter}
                localEntries={localEntries}
                sessionEntries={sessionEntries}
                tabs={tabs}
                selectedTabId={selectedTabId}
                onSelectTab={(id) => {
                  setSelectedTabId(id);
                  refreshData(undefined, id);
                }}
                freezeRules={freezeRules}
                searchQuery={searchQuery}
                onRefresh={() => refreshData()}
                onToggleStorageFreeze={handleToggleStorageFreeze}
                onNotify={notify}
                onCopy={handleCopy}
              />
            )}

            {activeTab === 'watcher' && (
              <WatcherTab
                events={watcherEvents}
                rules={freezeRules}
                canHookPage={adapter.capabilities.canHookPage}
                onRemoveRule={handleRemoveRule}
                onToggleRule={handleToggleRule}
                onNotify={notify}
              />
            )}

            {activeTab === 'tokens' && (
              <TokensTab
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
                entries={networkEntries}
                canHookPage={adapter.capabilities.canHookPage}
                searchQuery={searchQuery}
                onNotify={notify}
                onCopy={handleCopy}
              />
            )}

            {activeTab === 'console' && (
              <ConsoleTab
                entries={consoleEntries}
                canHookPage={adapter.capabilities.canHookPage}
              />
            )}
          </div>

          {displayMode === 'overlay' && dock === 'float' && (
            <div class="copi-resize-se" onPointerDown={startResize} title="Resize panel" />
          )}
        </div>
      )}

      {toast && <div class="copi-toast">{toast}</div>}
    </div>
  );
}
