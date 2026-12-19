import { Fragment, type JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { auditCookies } from '../../core/audit';
import { scanForTokens } from '../../core/decoders';
import { getLastPickedElement, startElementPicker, stopElementPicker } from '../../core/elements';
import type { I18nDict } from '../../core/i18n';
import {
  buildDiagnosticReport, buildSettingsBackup, downloadTextFile, formatBytes,
  gatherEnvironmentInfo, isPageUnlocked, parseSettingsBackup, togglePageUnlocker, unregisterAllServiceWorkers,
} from '../../core/page-utils';
import { fetchLatestReleaseInfo, RELEASES_PAGE_URL } from '../../core/update-check';
import type {
  ConsoleEntry, CookieItem, EnvironmentInfo, FreezeRule, MockRule,
  NetworkEntry, PickedElementInfo, SnippetItem, StorageEntry, UpdateCheckResult,
} from '../../types';
import { COPI_VERSION } from '../../version';
import { CheckIcon, CloseIcon, CopyIcon, PlusIcon, RefreshIcon, TrashIcon } from '../icons';
import { M3ActionMenu } from './M3Menu';
import { resetDismissedNotices } from './NoticeBanner';
import { type SnippetDraft, SnippetsPane } from './SnippetsPane';

interface ToolsTabProps {
  adapter: CopiAdapter;
  dict: I18nDict;
  canHookPage: boolean;
  currentDomain: string;
  snippets: SnippetItem[];
  cookies?: CookieItem[];
  localEntries?: StorageEntry[];
  sessionEntries?: StorageEntry[];
  networkEntries?: NetworkEntry[];
  consoleEntries?: ConsoleEntry[];
  freezeRules?: FreezeRule[];
  mockRules?: MockRule[];
  autoAttachDomains?: string[];
  fabHiddenDomains?: string[];
  maskSecrets?: boolean;
  updateInfo?: UpdateCheckResult | null;
  onUpdateInfoChange?: (info: UpdateCheckResult) => void;
  onSaveSnippets: (snippets: SnippetItem[]) => Promise<void>;
  onToggleAutoAttachDomain?: (domain: string) => Promise<void>;
  onToggleFabHiddenDomain?: (domain: string) => Promise<void>;
  onRestoreBackup?: (raw: string) => Promise<void>;
  onHardResetOrigin: () => Promise<void>;
  onHidePanelForPicker: (hide: boolean) => void;
  onHideFab?: () => void;
  onNotify: (msg: string) => void;
  onCopy: (text: string, label?: string) => void;
}

type ToolSubTab = 'elements' | 'snippets' | 'info';

export function ToolsTab({
  adapter, dict, canHookPage, currentDomain, snippets,
  cookies = [], localEntries = [], sessionEntries = [], networkEntries = [], consoleEntries = [],
  freezeRules = [], mockRules = [], autoAttachDomains = [], fabHiddenDomains = [], maskSecrets = false, updateInfo, onUpdateInfoChange,
  onSaveSnippets, onToggleAutoAttachDomain, onToggleFabHiddenDomain, onRestoreBackup, onHardResetOrigin,
  onHidePanelForPicker, onHideFab, onNotify, onCopy,
}: ToolsTabProps): JSX.Element {
  const [subTab, setSubTab] = useState<ToolSubTab>('elements');
  const settingsFileRef = useRef<HTMLInputElement | null>(null);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<PickedElementInfo | null>(null);
  const [editingSnippet, setEditingSnippet] = useState<SnippetDraft | null>(null);
  const [envInfo, setEnvInfo] = useState<EnvironmentInfo | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [unlocked, setUnlocked] = useState<boolean>(() => isPageUnlocked());

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    try {
      const res = adapter.checkForUpdate ? await adapter.checkForUpdate(true) : await fetchLatestReleaseInfo();
      onUpdateInfoChange?.(res);
      if (res.error) onNotify(`Update check failed: ${res.error}`);
      else if (res.hasUpdate) onNotify(`Update available: v${res.latestVersion}!`);
      else onNotify(`Copi v${COPI_VERSION} is up to date.`);
    } finally {
      setCheckingUpdate(false);
    }
  };

  useEffect(() => {
    if (subTab === 'info') gatherEnvironmentInfo().then(setEnvInfo).catch(() => {});
    return () => { if (picking) stopElementPicker(); };
  }, [subTab]);

  const handleStartPicker = () => {
    setPicking(true);
    onHidePanelForPicker(true);
    startElementPicker((info) => {
      setPicked(info);
      setPicking(false);
      onHidePanelForPicker(false);
      onNotify(`Picked <${info.tag}>`);
    });
    onNotify('Click or tap any page element (Esc to cancel).');
  };

  const handleMutatePicked = (mode: 'hide' | 'remove') => {
    const el = getLastPickedElement();
    if (!el || !(el instanceof HTMLElement)) {
      onNotify('Picked element is no longer available.');
      return;
    }
    if (mode === 'hide') {
      el.style.display = 'none';
      onNotify(`Hidden <${el.tagName.toLowerCase()}>.`);
    } else {
      el.remove();
      setPicked(null);
      onNotify('Removed element from DOM.');
    }
  };

  const handleDownloadReport = async (ext: 'md' | 'json') => {
    const env = envInfo ?? (await gatherEnvironmentInfo().catch(() => null));
    const rep = buildDiagnosticReport({
      domain: currentDomain, env, audit: auditCookies(cookies),
      tokens: scanForTokens({ cookies, localStorage: localEntries, sessionStorage: sessionEntries, network: networkEntries }),
      consoleEntries, networkEntries, maskSecrets,
    });
    const content = ext === 'md' ? rep.markdown : rep.json;
    const mime = ext === 'md' ? 'text/markdown;charset=utf-8' : 'application/json';
    downloadTextFile(`copi-report-${currentDomain || 'page'}.${ext}`, content, mime);
    onNotify(`Downloaded report (.${ext})${maskSecrets ? ' with secrets masked' : ''}.`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        <div class="copi-subtabs">
          <button type="button" class={`copi-subtab ${subTab === 'elements' ? 'active' : ''}`} onClick={() => setSubTab('elements')}>
            Element Picker
          </button>
          <button type="button" class={`copi-subtab ${subTab === 'snippets' ? 'active' : ''}`} onClick={() => setSubTab('snippets')}>
            Snippets ({snippets.length})
          </button>
          <button type="button" class={`copi-subtab ${subTab === 'info' ? 'active' : ''}`} onClick={() => setSubTab('info')}>
            Info &amp; Reset
          </button>
        </div>

        {subTab === 'elements' && canHookPage && (
          <button type="button" class="copi-btn primary sm" onClick={handleStartPicker}>
            {picking ? 'Picking… (Esc)' : dict.pickElement}
          </button>
        )}
        {subTab === 'snippets' && (
          <button
            type="button" class="copi-btn primary sm" style={{ marginLeft: 'auto' }}
            onClick={() => setEditingSnippet({ name: '', code: '', autoRunDomain: '' })}
          >
            <PlusIcon /> {dict.newSnippet}
          </button>
        )}
        {subTab === 'info' && (
          <button type="button" class="copi-btn sm" style={{ marginLeft: 'auto' }} onClick={() => gatherEnvironmentInfo().then(setEnvInfo)}>
            <RefreshIcon /> Refresh
          </button>
        )}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', overscrollBehavior: 'contain' }}>
        {subTab === 'elements' && (
          <div>
            {!canHookPage ? (
              <div class="copi-empty">Element Picker runs inside the In-Page Overlay.</div>
            ) : !picked ? (
              <div class="copi-card">
                <div class="copi-card-title"><span>DOM Element Picker &amp; Inspector</span></div>
                <p style={{ margin: '0 0 12px', fontSize: '12.5px', color: 'var(--md-on-surface-variant)' }}>
                  Click <b>Pick Element</b>, then click or tap any element on the page to inspect its CSS selector, XPath, box size, key computed styles, or hide/remove overlays.
                </p>
                <button type="button" class="copi-btn primary" onClick={handleStartPicker}>
                  Start Picking Element
                </button>
              </div>
            ) : (
              <div>
                <div class="copi-card">
                  <div class="copi-card-title">
                    <span style={{ fontFamily: 'var(--md-mono)', color: 'var(--md-primary)' }}>
                      &lt;{picked.tag}{picked.id ? `#${picked.id}` : ''}&gt; ({picked.rect.width} × {picked.rect.height})
                    </span>
                    <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                      <button type="button" class="copi-btn sm" onClick={() => onCopy(picked.selector, 'CSS selector copied')}>
                        <CopyIcon /> CSS
                      </button>
                      <button type="button" class="copi-btn sm" onClick={() => onCopy(picked.xpath, 'XPath copied')}>
                        <CopyIcon /> XPath
                      </button>
                      <button type="button" class="copi-btn sm" onClick={() => onCopy(picked.html, 'outerHTML copied')}>
                        <CopyIcon /> HTML
                      </button>
                      <button type="button" class="copi-btn sm" onClick={() => handleMutatePicked('hide')}>
                        Hide
                      </button>
                      <button type="button" class="copi-btn danger sm" onClick={() => handleMutatePicked('remove')}>
                        <TrashIcon /> Remove
                      </button>
                    </div>
                  </div>
                  <div class="copi-kv-grid">
                    <span class="copi-kv-key">CSS</span>
                    <span class="copi-kv-val">{picked.selector}</span>
                    <span class="copi-kv-key">XPath</span>
                    <span class="copi-kv-val">{picked.xpath}</span>
                    {picked.textPreview && (
                      <>
                        <span class="copi-kv-key">Text</span>
                        <span class="copi-kv-val">{picked.textPreview}</span>
                      </>
                    )}
                    {Object.entries(picked.styles).map(([k, v]) => (
                      <Fragment key={k}>
                        <span class="copi-kv-key">{k}</span>
                        <span class="copi-kv-val">{v}</span>
                      </Fragment>
                    ))}
                  </div>
                </div>
                <div class="copi-card">
                  <div class="copi-card-title"><span>outerHTML</span></div>
                  <pre class="copi-pre">{picked.html}</pre>
                </div>
              </div>
            )}
          </div>
        )}

        {subTab === 'snippets' && (
          <SnippetsPane
            snippets={snippets}
            canHookPage={canHookPage}
            currentDomain={currentDomain}
            editingSnippet={editingSnippet}
            onEditSnippetChange={setEditingSnippet}
            onSaveSnippets={onSaveSnippets}
            onNotify={onNotify}
          />
        )}

        {subTab === 'info' && (
          <div>
            <div class="copi-card">
              <div class="copi-card-title"><span>Page Utilities &amp; Anti-Annoyance</span></div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {canHookPage && (
                  <button
                    type="button" class={`copi-btn ${unlocked ? 'primary' : ''}`}
                    onClick={() => {
                      const next = togglePageUnlocker();
                      setUnlocked(next);
                      onNotify(next ? 'Text selection, copy & right-click unlocked.' : 'Page unlocker disabled.');
                    }}
                  >
                    {unlocked && <CheckIcon />} {unlocked ? dict.unlockedCopy : dict.unlockCopy}
                  </button>
                )}
                {adapter.capabilities.runtime === 'extension' && onToggleAutoAttachDomain && currentDomain && currentDomain !== '*' && (() => {
                  const clean = currentDomain.replace(/^\./, '').toLowerCase();
                  const isAuto = autoAttachDomains.some((d) => d.toLowerCase() === clean);
                  return (
                    <button type="button" class={`copi-btn ${isAuto ? 'primary' : ''}`} onClick={() => onToggleAutoAttachDomain(currentDomain)}>
                      {isAuto && <CheckIcon />} Auto-Open Overlay on {clean}
                    </button>
                  );
                })()}
                {onHideFab && (
                  <button type="button" class="copi-btn sm" onClick={onHideFab}>
                    Hide Floating Icon
                  </button>
                )}
                {onToggleFabHiddenDomain && currentDomain && currentDomain !== '*' && (() => {
                  const clean = currentDomain.replace(/^\./, '').toLowerCase();
                  const isBlocked = fabHiddenDomains.some((d) => d.toLowerCase() === clean);
                  return (
                    <button type="button" class={`copi-btn sm ${isBlocked ? 'primary' : ''}`} onClick={() => onToggleFabHiddenDomain(currentDomain)}>
                      {isBlocked ? `Unhide Icon on ${clean}` : `Hide Icon on ${clean}`}
                    </button>
                  );
                })()}
                <button
                  type="button" class="copi-btn sm"
                  onClick={() => {
                    resetDismissedNotices();
                    onNotify('All hidden notices restored.');
                  }}
                >
                  Restore Hidden Notices
                </button>
                <button
                  type="button" class="copi-btn danger"
                  onClick={async () => {
                    if (!confirm(`Hard reset ALL data for ${currentDomain}? (Cookies, localStorage, sessionStorage, IndexedDB, Cache API, Service Workers)`)) return;
                    await onHardResetOrigin();
                    gatherEnvironmentInfo().then(setEnvInfo);
                  }}
                >
                  <TrashIcon /> {dict.hardReset}
                </button>
              </div>
              <p style={{ margin: '8px 0 0', fontSize: '11.5px', color: 'var(--md-on-surface-muted)' }}>
                Runtime: {adapter.capabilities.label}
              </p>
              {onToggleFabHiddenDomain && fabHiddenDomains.length > 0 && (
                <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center', marginTop: '8px' }}>
                  <span style={{ fontSize: '11px', color: 'var(--md-on-surface-muted)' }}>Icon hidden on:</span>
                  {fabHiddenDomains.map((dom) => (
                    <button
                      key={dom}
                      type="button"
                      class="copi-btn sm"
                      title={`Re-enable floating icon on ${dom}`}
                      aria-label={`Unhide icon on ${dom}`}
                      onClick={() => onToggleFabHiddenDomain(dom)}
                      style={{ minHeight: '24px', padding: '0 8px', fontSize: '11px' }}
                    >
                      {dom} <CloseIcon size={11} />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div class="copi-card">
              <div class="copi-card-title">
                <span>Copi v{COPI_VERSION} &amp; Updates</span>
                {updateInfo?.hasUpdate && <span class="copi-badge amber">v{updateInfo.latestVersion} available</span>}
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center' }}>
                <button type="button" class="copi-btn sm" disabled={checkingUpdate} onClick={() => void handleCheckUpdate()}>
                  {checkingUpdate ? 'Checking...' : 'Check for Updates'}
                </button>
                <a
                  class={`copi-btn sm ${updateInfo?.hasUpdate ? 'primary' : ''}`}
                  href={updateInfo?.releaseUrl || RELEASES_PAGE_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ textDecoration: 'none' }}
                >
                  {updateInfo?.hasUpdate ? `Download v${updateInfo.latestVersion}` : 'Open Releases'}
                </a>
              </div>
              {updateInfo && (
                <p style={{ margin: '8px 0 0', fontSize: '11.5px', color: 'var(--md-on-surface-muted)' }}>
                  {updateInfo.error
                    ? `Last check error: ${updateInfo.error}`
                    : updateInfo.hasUpdate
                      ? `New release v${updateInfo.latestVersion} ready (installed v${updateInfo.currentVersion}).`
                      : `Up to date on v${COPI_VERSION} (checked ${new Date(updateInfo.checkedAt).toLocaleTimeString()}).`}
                </p>
              )}
            </div>

            <div class="copi-card">
              <div class="copi-card-title"><span>Diagnostic Report &amp; Settings Backup</span></div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <M3ActionMenu
                  label="Download Report"
                  ariaLabel="Download diagnostic report"
                  items={[
                    { id: 'md', label: 'Markdown report', hint: '.md', onSelect: () => handleDownloadReport('md') },
                    { id: 'json', label: 'JSON report', hint: '.json', onSelect: () => handleDownloadReport('json') },
                  ]}
                />
                <button
                  type="button" class="copi-btn sm"
                  onClick={async () => {
                    const settings = await adapter.getSettings();
                    downloadTextFile('copi-settings-backup.json', buildSettingsBackup({ settings, freezeRules, mockRules, snippets }), 'application/json');
                    onNotify('Exported settings, freeze rules, mocks & snippets.');
                  }}
                >
                  Export Settings
                </button>
                {onRestoreBackup && (
                  <>
                    <input
                      ref={settingsFileRef} type="file" accept=".json" style={{ display: 'none' }}
                      onChange={async (e) => {
                        const input = e.target as HTMLInputElement;
                        const file = input.files?.[0];
                        input.value = '';
                        if (!file) return;
                        try {
                          const raw = await file.text();
                          parseSettingsBackup(raw);
                          await onRestoreBackup(raw);
                        } catch (err) {
                          onNotify(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
                        }
                      }}
                    />
                    <button type="button" class="copi-btn sm" onClick={() => settingsFileRef.current?.click()}>
                      Import Settings
                    </button>
                  </>
                )}
              </div>
              <p style={{ margin: '8px 0 0', fontSize: '11.5px', color: 'var(--md-on-surface-muted)' }}>
                Diagnostic reports automatically redact tokens when Mask Secrets is ON. Settings backup includes protected domains, freeze rules, mock rules, and snippets.
              </p>
            </div>

            {envInfo && (
              <>
                <div class="copi-card">
                  <div class="copi-card-title"><span>Environment</span></div>
                  <div class="copi-kv-grid">
                    <span class="copi-kv-key">Origin</span>
                    <span class="copi-kv-val">{envInfo.origin}</span>
                    <span class="copi-kv-key">Viewport</span>
                    <span class="copi-kv-val">{envInfo.viewport} @ {envInfo.dpr}x</span>
                    <span class="copi-kv-key">Screen</span>
                    <span class="copi-kv-val">{envInfo.screen}</span>
                    <span class="copi-kv-key">Online / Cookies</span>
                    <span class="copi-kv-val">{envInfo.online ? 'Online' : 'Offline'} · {envInfo.cookieEnabled ? 'Enabled' : 'Disabled'}</span>
                    <span class="copi-kv-key">Storage Estimate</span>
                    <span class="copi-kv-val">{formatBytes(envInfo.storageUsageBytes)} / {formatBytes(envInfo.storageQuotaBytes)}</span>
                    <span class="copi-kv-key">Language / Platform</span>
                    <span class="copi-kv-val">{envInfo.language} · {envInfo.platform}</span>
                    <span class="copi-kv-key">Referrer</span>
                    <span class="copi-kv-val">{envInfo.referrer}</span>
                    <span class="copi-kv-key">User-Agent</span>
                    <span class="copi-kv-val">{envInfo.userAgent}</span>
                  </div>
                </div>

                <div class="copi-card">
                  <div class="copi-card-title">
                    <span>Service Workers ({envInfo.serviceWorkers.length})</span>
                    {envInfo.serviceWorkers.length > 0 && (
                      <button
                        type="button" class="copi-btn danger sm"
                        onClick={async () => {
                          const n = await unregisterAllServiceWorkers();
                          onNotify(`Unregistered ${n} Service Worker(s).`);
                          gatherEnvironmentInfo().then(setEnvInfo);
                        }}
                      >
                        Unregister All
                      </button>
                    )}
                  </div>
                  {envInfo.serviceWorkers.length === 0 ? (
                    <div style={{ fontSize: '12px', color: 'var(--md-on-surface-muted)' }}>No active Service Workers on this origin.</div>
                  ) : (
                    envInfo.serviceWorkers.map((sw) => (
                      <div key={sw.scope} style={{ fontFamily: 'var(--md-mono)', fontSize: '11.5px', padding: '6px 0', borderBottom: '1px solid var(--md-outline-variant)' }}>
                        <span class="copi-badge green" style={{ marginRight: '6px' }}>{sw.state}</span>
                        <span>{sw.scriptURL}</span>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
