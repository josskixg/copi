import { Fragment, type JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { auditCookies } from '../../core/audit';
import { scanForTokens } from '../../core/decoders';
import { getLastPickedElement, startElementPicker, stopElementPicker } from '../../core/elements';
import type { I18nDict } from '../../core/i18n';
import {
  buildDiagnosticReport,
  buildSettingsBackup,
  DEFAULT_SNIPPETS,
  downloadTextFile,
  formatBytes,
  gatherEnvironmentInfo,
  isPageUnlocked,
  parseSettingsBackup,
  runSnippetCode,
  togglePageUnlocker,
  unregisterAllServiceWorkers,
} from '../../core/page-utils';
import type {
  ConsoleEntry,
  CookieItem,
  FreezeRule,
  MockRule,
  NetworkEntry,
  EnvironmentInfo,
  PickedElementInfo,
  SnippetItem,
  StorageEntry,
} from '../../types';
import { CopyIcon, PlusIcon, RefreshIcon, TrashIcon } from '../icons';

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
  maskSecrets?: boolean;
  onSaveSnippets: (snippets: SnippetItem[]) => Promise<void>;
  onRestoreBackup?: (raw: string) => Promise<void>;
  onHardResetOrigin: () => Promise<void>;
  onHidePanelForPicker: (hide: boolean) => void;
  onNotify: (msg: string) => void;
  onCopy: (text: string, label?: string) => void;
}

type ToolSubTab = 'elements' | 'snippets' | 'info';

export function ToolsTab({
  adapter,
  dict,
  canHookPage,
  currentDomain,
  snippets,
  cookies = [],
  localEntries = [],
  sessionEntries = [],
  networkEntries = [],
  consoleEntries = [],
  freezeRules = [],
  mockRules = [],
  maskSecrets = false,
  onSaveSnippets,
  onRestoreBackup,
  onHardResetOrigin,
  onHidePanelForPicker,
  onNotify,
  onCopy,
}: ToolsTabProps): JSX.Element {
  const [subTab, setSubTab] = useState<ToolSubTab>('elements');
  const settingsFileRef = useRef<HTMLInputElement | null>(null);

  // Element picker state
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<PickedElementInfo | null>(null);

  // Snippets state
  const [editingSnippet, setEditingSnippet] = useState<{
    id?: string;
    name: string;
    code: string;
    autoRunDomain: string;
  } | null>(null);

  // Info state
  const [envInfo, setEnvInfo] = useState<EnvironmentInfo | null>(null);
  const [unlocked, setUnlocked] = useState<boolean>(() => isPageUnlocked());

  useEffect(() => {
    if (subTab === 'info') {
      gatherEnvironmentInfo().then(setEnvInfo).catch(() => {});
    }
    return () => {
      if (picking) stopElementPicker();
    };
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

  const handleSaveSnippet = async () => {
    if (!editingSnippet || !editingSnippet.name.trim() || !editingSnippet.code.trim()) {
      onNotify('Snippet name and code are required.');
      return;
    }
    const cleanDomain = editingSnippet.autoRunDomain.trim().toLowerCase();
    let next: SnippetItem[];
    if (editingSnippet.id) {
      next = snippets.map((s) =>
        s.id === editingSnippet.id
          ? { ...s, name: editingSnippet.name.trim(), code: editingSnippet.code, autoRunDomain: cleanDomain || undefined }
          : s,
      );
    } else {
      next = [
        {
          id: `snip-${Date.now().toString(36)}`,
          name: editingSnippet.name.trim(),
          code: editingSnippet.code,
          autoRunDomain: cleanDomain || undefined,
          createdAt: Date.now(),
        },
        ...snippets,
      ];
    }
    await onSaveSnippets(next);
    setEditingSnippet(null);
    onNotify('Snippet saved.');
  };

  const handleRunSnippet = (s: SnippetItem) => {
    const res = runSnippetCode(s.code);
    onNotify(res.ok ? `Ran "${s.name}": ${res.result}` : `Error: ${res.result}`);
  };

  const handleToggleAutoRun = async (s: SnippetItem) => {
    const nextDomain = s.autoRunDomain ? undefined : currentDomain;
    const next = snippets.map((item) => (item.id === s.id ? { ...item, autoRunDomain: nextDomain } : item));
    await onSaveSnippets(next);
    onNotify(nextDomain ? `Auto-run enabled on ${nextDomain}.` : 'Auto-run disabled.');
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
            type="button"
            class="copi-btn primary sm"
            style={{ marginLeft: 'auto' }}
            onClick={() => setEditingSnippet({ name: '', code: '', autoRunDomain: '' })}
          >
            <PlusIcon /> {dict.newSnippet}
          </button>
        )}
        {subTab === 'info' && (
          <button
            type="button"
            class="copi-btn sm"
            style={{ marginLeft: 'auto' }}
            onClick={() => gatherEnvironmentInfo().then(setEnvInfo)}
          >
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
          <div>
            {editingSnippet && (
              <div class="copi-card">
                <div class="copi-card-title">
                  <span>{editingSnippet.id ? 'Edit Snippet' : 'New Quick Snippet'}</span>
                  <button type="button" class="copi-btn sm" onClick={() => setEditingSnippet(null)}>Cancel</button>
                </div>
                <div class="copi-form-grid">
                  <label class="copi-field">
                    <span class="copi-label">Name</span>
                    <input
                      class="copi-input"
                      value={editingSnippet.name}
                      onInput={(e) => setEditingSnippet({ ...editingSnippet, name: (e.target as HTMLInputElement).value })}
                      placeholder="Dump Auth Token"
                    />
                  </label>
                  <label class="copi-field">
                    <span class="copi-label">Auto-run Domain (optional)</span>
                    <input
                      class="copi-input"
                      value={editingSnippet.autoRunDomain}
                      onInput={(e) => setEditingSnippet({ ...editingSnippet, autoRunDomain: (e.target as HTMLInputElement).value })}
                      placeholder={currentDomain}
                    />
                  </label>
                  <label class="copi-field full">
                    <span class="copi-label">JavaScript</span>
                    <textarea
                      class="copi-textarea"
                      style={{ minHeight: '110px' }}
                      value={editingSnippet.code}
                      onInput={(e) => setEditingSnippet({ ...editingSnippet, code: (e.target as HTMLTextAreaElement).value })}
                    />
                  </label>
                </div>
                <div style={{ marginTop: '10px' }}>
                  <button type="button" class="copi-btn primary" onClick={handleSaveSnippet}>Save Snippet</button>
                </div>
              </div>
            )}

            {snippets.length === 0 && !editingSnippet && (
              <div class="copi-empty" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '10px' }}>
                <span>No snippets saved.</span>
                <button
                  type="button"
                  class="copi-btn sm"
                  onClick={async () => {
                    await onSaveSnippets(DEFAULT_SNIPPETS);
                    onNotify(`Restored ${DEFAULT_SNIPPETS.length} default snippets.`);
                  }}
                >
                  Restore Default Snippets
                </button>
              </div>
            )}

            {snippets.map((s) => (
              <div key={s.id} class="copi-card">
                <div class="copi-card-title">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ color: 'var(--md-on-surface)', fontWeight: 600 }}>{s.name}</span>
                    {s.autoRunDomain && <span class="copi-badge green">Auto: {s.autoRunDomain}</span>}
                  </div>
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                    {canHookPage && (
                      <button type="button" class="copi-btn primary sm" onClick={() => handleRunSnippet(s)}>
                        Run
                      </button>
                    )}
                    <button type="button" class={`copi-btn sm ${s.autoRunDomain ? 'primary' : ''}`} onClick={() => handleToggleAutoRun(s)}>
                      {s.autoRunDomain ? 'Disable Auto' : 'Auto on Site'}
                    </button>
                    <button
                      type="button"
                      class="copi-btn sm"
                      onClick={() =>
                        setEditingSnippet({
                          id: s.id,
                          name: s.name,
                          code: s.code,
                          autoRunDomain: s.autoRunDomain ?? '',
                        })
                      }
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      class="copi-btn danger sm"
                      aria-label="Delete snippet"
                      onClick={async () => {
                        await onSaveSnippets(snippets.filter((x) => x.id !== s.id));
                        onNotify('Snippet deleted.');
                      }}
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </div>
                <pre class="copi-pre" style={{ maxHeight: '90px' }}>{s.code}</pre>
              </div>
            ))}
          </div>
        )}

        {subTab === 'info' && (
          <div>
            <div class="copi-card">
              <div class="copi-card-title"><span>Page Utilities &amp; Anti-Annoyance</span></div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                {canHookPage && (
                  <button
                    type="button"
                    class={`copi-btn ${unlocked ? 'primary' : ''}`}
                    onClick={() => {
                      const next = togglePageUnlocker();
                      setUnlocked(next);
                      onNotify(next ? 'Text selection, copy & right-click unlocked.' : 'Page unlocker disabled.');
                    }}
                  >
                    {unlocked ? dict.unlockedCopy : dict.unlockCopy}
                  </button>
                )}
                <button
                  type="button"
                  class="copi-btn danger"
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
            </div>

            <div class="copi-card">
              <div class="copi-card-title"><span>Diagnostic Report &amp; Settings Backup</span></div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  class="copi-btn primary sm"
                  onClick={async () => {
                    const env = envInfo ?? (await gatherEnvironmentInfo().catch(() => null));
                    const rep = buildDiagnosticReport({
                      domain: currentDomain,
                      env,
                      audit: auditCookies(cookies),
                      tokens: scanForTokens({ cookies, localStorage: localEntries, sessionStorage: sessionEntries, network: networkEntries }),
                      consoleEntries,
                      networkEntries,
                      maskSecrets,
                    });
                    downloadTextFile(`copi-report-${currentDomain || 'page'}.md`, rep.markdown, 'text/markdown;charset=utf-8');
                    onNotify(`Downloaded report (.md)${maskSecrets ? ' with secrets masked' : ''}.`);
                  }}
                >
                  Report (.md)
                </button>
                <button
                  type="button"
                  class="copi-btn sm"
                  onClick={async () => {
                    const env = envInfo ?? (await gatherEnvironmentInfo().catch(() => null));
                    const rep = buildDiagnosticReport({
                      domain: currentDomain,
                      env,
                      audit: auditCookies(cookies),
                      tokens: scanForTokens({ cookies, localStorage: localEntries, sessionStorage: sessionEntries, network: networkEntries }),
                      consoleEntries,
                      networkEntries,
                      maskSecrets,
                    });
                    downloadTextFile(`copi-report-${currentDomain || 'page'}.json`, rep.json, 'application/json');
                    onNotify(`Downloaded report (.json)${maskSecrets ? ' with secrets masked' : ''}.`);
                  }}
                >
                  Report (.json)
                </button>
                <button
                  type="button"
                  class="copi-btn sm"
                  onClick={async () => {
                    const settings = await adapter.getSettings();
                    const json = buildSettingsBackup({ settings, freezeRules, mockRules, snippets });
                    downloadTextFile(`copi-settings-backup.json`, json, 'application/json');
                    onNotify('Exported settings, freeze rules, mocks & snippets.');
                  }}
                >
                  Export Settings
                </button>
                {onRestoreBackup && (
                  <>
                    <input
                      ref={settingsFileRef}
                      type="file"
                      accept=".json"
                      style={{ display: 'none' }}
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
                    <span class="copi-kv-val">
                      {formatBytes(envInfo.storageUsageBytes)} / {formatBytes(envInfo.storageQuotaBytes)}
                    </span>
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
                        type="button"
                        class="copi-btn danger sm"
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
