import type { JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { decryptBundlePayload, encryptBundleText, isEncryptedPayload } from '../../core/crypto';
import { diffSessions } from '../../core/diff';
import {
  exportCookieHeader,
  exportCurlSnippet,
  exportEditThisCookieJson,
  exportGoNetHttpSnippet,
  exportNetscapeCookiesTxt,
  exportPlaywrightSnippet,
  exportPowerShellSnippet,
  exportPuppeteerSnippet,
  exportPythonRequestsSnippet,
  exportSessionBundle,
  type ExportFormat,
  parseImportText,
} from '../../core/formats';
import type { I18nDict } from '../../core/i18n';
import type { CookieItem, SessionProfile, StorageEntry } from '../../types';
import { CopyIcon, PlusIcon, TrashIcon } from '../icons';

interface VaultTabProps {
  adapter: CopiAdapter;
  dict: I18nDict;
  profiles: SessionProfile[];
  cookies: CookieItem[];
  localEntries: StorageEntry[];
  sessionEntries: StorageEntry[];
  currentOrigin: string;
  currentDomain: string;
  currentUrl: string;
  selectedTabId?: number;
  flowBaseline?: SessionProfile | null;
  jumpToDiffSeq?: number;
  onCaptureBaseline?: () => void;
  onClearBaseline?: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onCopy: (text: string, label?: string) => void;
}

type VaultSubTab = 'profiles' | 'diff' | 'export' | 'import';

export function VaultTab({
  adapter,
  dict,
  profiles,
  cookies,
  localEntries,
  sessionEntries,
  currentOrigin,
  currentDomain,
  currentUrl,
  selectedTabId,
  flowBaseline = null,
  jumpToDiffSeq = 0,
  onCaptureBaseline,
  onClearBaseline,
  onRefresh,
  onNotify,
  onCopy,
}: VaultTabProps): JSX.Element {
  const [subTab, setSubTab] = useState<VaultSubTab>('profiles');
  const [profileName, setProfileName] = useState('');
  const [exportFmt, setExportFmt] = useState<ExportFormat>('copi-bundle');
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [encryptedPreview, setEncryptedPreview] = useState<string | null>(null);

  const [importText, setImportText] = useState('');
  const [importPassphrase, setImportPassphrase] = useState('');
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [busy, setBusy] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [diffBaseId, setDiffBaseId] = useState<string>('live');
  const [diffTargetId, setDiffTargetId] = useState<string>('');

  useEffect(() => {
    if (jumpToDiffSeq > 0 && flowBaseline) {
      setDiffBaseId('baseline');
      setDiffTargetId('live');
      setSubTab('diff');
    }
  }, [jumpToDiffSeq, flowBaseline]);

  const localMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const e of localEntries) m[e.key] = e.value;
    return m;
  }, [localEntries]);

  const sessionMap = useMemo(() => {
    const m: Record<string, string> = {};
    for (const e of sessionEntries) m[e.key] = e.value;
    return m;
  }, [sessionEntries]);

  const liveSnapshot = useMemo(
    () => ({ cookies, localStorage: localMap, sessionStorage: sessionMap }),
    [cookies, localMap, sessionMap],
  );

  const diffReport = useMemo(() => {
    const resolveSnap = (id: string) => {
      if (id === 'baseline' && flowBaseline) return flowBaseline;
      if (id === 'live') return liveSnapshot;
      return profiles.find((p) => p.id === id) ?? liveSnapshot;
    };
    const base = resolveSnap(diffBaseId);
    const targetId = diffTargetId || (flowBaseline ? 'live' : profiles[0]?.id || 'live');
    const target = resolveSnap(targetId);
    return diffSessions(base, target);
  }, [diffBaseId, diffTargetId, profiles, liveSnapshot, flowBaseline]);

  const exportedRaw = useMemo(() => {
    switch (exportFmt) {
      case 'json':
        return exportEditThisCookieJson(cookies);
      case 'netscape':
        return exportNetscapeCookiesTxt(cookies);
      case 'header':
        return exportCookieHeader(cookies);
      case 'curl':
        return exportCurlSnippet(cookies, currentUrl);
      case 'python':
        return exportPythonRequestsSnippet(cookies, currentUrl);
      case 'playwright':
        return exportPlaywrightSnippet(cookies);
      case 'puppeteer':
        return exportPuppeteerSnippet(cookies, currentUrl);
      case 'go':
        return exportGoNetHttpSnippet(cookies, currentUrl);
      case 'powershell':
        return exportPowerShellSnippet(cookies, currentUrl);
      case 'copi-bundle':
      default:
        return exportSessionBundle({
          origin: currentOrigin,
          domain: currentDomain,
          cookies,
          localStorage: localMap,
          sessionStorage: sessionMap,
        });
    }
  }, [exportFmt, cookies, currentUrl, currentOrigin, currentDomain, localMap, sessionMap]);

  const handleSaveProfile = async () => {
    const name = profileName.trim() || `${currentDomain} (${new Date().toLocaleTimeString()})`;
    setBusy(true);
    try {
      const profile: SessionProfile = {
        id: `prof-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name,
        origin: currentOrigin,
        domain: currentDomain,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        cookies,
        localStorage: localMap,
        sessionStorage: sessionMap,
      };
      await adapter.saveProfile(profile);
      setProfileName('');
      await onRefresh();
      onNotify(`Saved profile "${name}" (${cookies.length} cookies).`);
    } catch (err) {
      onNotify(`Save failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleApplyProfile = async (profile: SessionProfile) => {
    if (!confirm(`Apply profile "${profile.name}"? Current cookies & storage will be replaced.`)) return;
    setBusy(true);
    try {
      await adapter.clearCookies(profile.domain);
      for (const c of profile.cookies) {
        await adapter.setCookie({
          name: c.name,
          value: c.value,
          domain: c.domain,
          path: c.path,
          secure: c.secure,
          httpOnly: c.httpOnly,
          sameSite: c.sameSite,
          expirationDate: c.expirationDate,
        });
      }
      await adapter.clearStorage('localStorage', selectedTabId);
      for (const [k, v] of Object.entries(profile.localStorage)) {
        await adapter.setStorageItem('localStorage', k, v, selectedTabId);
      }
      await adapter.clearStorage('sessionStorage', selectedTabId);
      for (const [k, v] of Object.entries(profile.sessionStorage)) {
        await adapter.setStorageItem('sessionStorage', k, v, selectedTabId);
      }
      await onRefresh();
      onNotify(`Applied "${profile.name}". Reload the page if needed.`);
    } catch (err) {
      onNotify(`Switch failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleEncryptExport = async () => {
    try {
      const payload = await encryptBundleText(exportedRaw, exportPassphrase);
      const serialized = JSON.stringify(payload, null, 2);
      setEncryptedPreview(serialized);
      onCopy(serialized, 'Encrypted AES-GCM bundle copied');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err));
    }
  };

  const importPreview = useMemo(() => {
    const raw = importText.trim();
    if (!raw) return null;
    if (raw.startsWith('{')) {
      try {
        const obj = JSON.parse(raw);
        if (isEncryptedPayload(obj)) {
          return { kind: 'encrypted' as const, label: 'AES-256-GCM encrypted bundle detected — enter passphrase to import.' };
        }
      } catch {
        // Fall through to general parser
      }
    }
    try {
      const parsed = parseImportText(raw, currentDomain);
      const localCount = Object.keys(parsed.localStorage ?? {}).length;
      const sessionCount = Object.keys(parsed.sessionStorage ?? {}).length;
      if (parsed.cookies.length === 0 && localCount === 0 && sessionCount === 0) {
        return { kind: 'warn' as const, label: 'No cookies or storage entries detected yet.' };
      }
      const parts = [`${parsed.cookies.length} cookies`];
      if (localCount > 0) parts.push(`${localCount} localStorage`);
      if (sessionCount > 0) parts.push(`${sessionCount} sessionStorage`);
      return { kind: 'ok' as const, label: `Detected: ${parts.join(' · ')}` };
    } catch {
      return { kind: 'warn' as const, label: 'Format not recognized yet.' };
    }
  }, [importText, currentDomain]);

  const handleLoadImportFile = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      setImportText(text);
      onNotify(`Loaded "${file.name}" (${file.size} B).`);
    } catch (err) {
      onNotify(`File read failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDownloadExport = () => {
    const content = encryptedPreview ?? exportedRaw;
    const ext = encryptedPreview
      ? 'copi.enc.json'
      : exportFmt === 'netscape'
        ? 'cookies.txt'
        : exportFmt === 'python'
          ? 'py'
          : exportFmt === 'go'
            ? 'go'
            : exportFmt === 'powershell'
              ? 'ps1'
              : exportFmt === 'playwright' || exportFmt === 'puppeteer'
                ? 'js'
                : exportFmt === 'curl'
                  ? 'sh'
                  : exportFmt === 'header'
                    ? 'txt'
                    : 'json';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `copi-${currentDomain || 'session'}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify('Export downloaded.');
  };

  const handleImport = async () => {
    if (!importText.trim()) {
      onNotify('Paste data to import first.');
      return;
    }
    setBusy(true);
    try {
      let textToParse = importText.trim();
      if (textToParse.startsWith('{')) {
        let maybeObj: unknown = null;
        try {
          maybeObj = JSON.parse(textToParse);
        } catch {
          maybeObj = null;
        }
        if (isEncryptedPayload(maybeObj)) {
          // Surface WebCrypto, base64, or passphrase errors directly
          textToParse = await decryptBundlePayload(maybeObj, importPassphrase);
        }
      }

      const parsed = parseImportText(textToParse, currentDomain);
      if (replaceExisting) {
        await adapter.clearCookies(currentDomain);
      }

      let okCount = 0;
      let failedCount = 0;
      for (const c of parsed.cookies) {
        try {
          await adapter.setCookie(c);
          okCount++;
        } catch {
          failedCount++;
        }
      }

      let storageCount = 0;
      if (parsed.localStorage) {
        for (const [k, v] of Object.entries(parsed.localStorage)) {
          await adapter.setStorageItem('localStorage', k, String(v), selectedTabId);
          storageCount++;
        }
      }
      if (parsed.sessionStorage) {
        for (const [k, v] of Object.entries(parsed.sessionStorage)) {
          await adapter.setStorageItem('sessionStorage', k, String(v), selectedTabId);
          storageCount++;
        }
      }

      await onRefresh();
      const extra =
        parsed.kind === 'curl' && parsed.curlMeta
          ? ` (${parsed.curlMeta.method} ${parsed.curlMeta.url || currentDomain})`
          : storageCount > 0
            ? `, ${storageCount} storage keys`
            : '';
      const failNote = failedCount > 0 ? `, ${failedCount} failed` : '';
      onNotify(`Imported (${parsed.kind}): ${okCount} cookies${failNote}${extra}.`);
    } catch (err) {
      onNotify(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        <div class="copi-subtabs">
          <button
            type="button"
            class={`copi-subtab ${subTab === 'profiles' ? 'active' : ''}`}
            onClick={() => setSubTab('profiles')}
          >
            Profiles ({profiles.length})
          </button>
          <button
            type="button"
            class={`copi-subtab ${subTab === 'diff' ? 'active' : ''}`}
            onClick={() => setSubTab('diff')}
          >
            Session Diff
          </button>
          <button
            type="button"
            class={`copi-subtab ${subTab === 'export' ? 'active' : ''}`}
            onClick={() => { setSubTab('export'); setEncryptedPreview(null); }}
          >
            Export &amp; Encrypt
          </button>
          <button
            type="button"
            class={`copi-subtab ${subTab === 'import' ? 'active' : ''}`}
            onClick={() => setSubTab('import')}
          >
            Import / cURL
          </button>
        </div>
        {onCaptureBaseline && (
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
            {flowBaseline ? (
              <>
                <button
                  type="button"
                  class="copi-btn primary sm"
                  onClick={() => {
                    setDiffBaseId('baseline');
                    setDiffTargetId('live');
                    setSubTab('diff');
                  }}
                >
                  Show Flow Diff
                </button>
                {onClearBaseline && (
                  <button type="button" class="copi-btn sm" onClick={onClearBaseline}>
                    Clear Baseline
                  </button>
                )}
              </>
            ) : (
              <button type="button" class="copi-btn sm" onClick={onCaptureBaseline}>
                Capture Flow
              </button>
            )}
          </div>
        )}
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', overscrollBehavior: 'contain' }}>
        {subTab === 'profiles' && (
          <div>
            <div class="copi-card">
              <div class="copi-card-title">
                <span>Save Session Snapshot ({currentDomain})</span>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <input
                  class="copi-input"
                  style={{ flex: 1, minWidth: '180px' }}
                  placeholder="Profile name (e.g. Main, Admin, Alt Account)…"
                  value={profileName}
                  onInput={(e) => setProfileName((e.target as HTMLInputElement).value)}
                />
                <button type="button" class="copi-btn primary" disabled={busy} onClick={handleSaveProfile}>
                  <PlusIcon /> Snapshot ({cookies.length}C / {localEntries.length}L / {sessionEntries.length}S)
                </button>
              </div>
            </div>

            {profiles.length === 0 ? (
              <div class="copi-empty">
                {dict.profilesEmpty}
              </div>
            ) : (
              profiles.map((p) => (
                <div key={p.id} class="copi-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{p.name}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--md-on-surface-muted)', fontFamily: 'var(--md-mono)' }}>
                        {p.domain} · {p.cookies.length} cookies · {Object.keys(p.localStorage).length} local · {Object.keys(p.sessionStorage).length} session
                      </div>
                    </div>
                    <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px' }}>
                      <button type="button" class="copi-btn primary sm" disabled={busy} onClick={() => handleApplyProfile(p)}>
                        Apply
                      </button>
                      <button
                        type="button"
                        class="copi-btn sm"
                        onClick={() => {
                          setDiffBaseId('live');
                          setDiffTargetId(p.id);
                          setSubTab('diff');
                        }}
                      >
                        Diff
                      </button>
                      <button
                        type="button"
                        class="copi-btn sm"
                        aria-label="Copy profile JSON"
                        onClick={() =>
                          onCopy(
                            exportSessionBundle({
                              origin: p.origin,
                              domain: p.domain,
                              cookies: p.cookies,
                              localStorage: p.localStorage,
                              sessionStorage: p.sessionStorage,
                            }),
                            'Profile JSON copied',
                          )
                        }
                      >
                        <CopyIcon />
                      </button>
                      <button
                        type="button"
                        class="copi-btn danger sm"
                        aria-label="Delete profile"
                        onClick={async () => {
                          await adapter.deleteProfile(p.id);
                          await onRefresh();
                          onNotify(`Deleted profile "${p.name}".`);
                        }}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {subTab === 'diff' && (
          <div>
            <div class="copi-card">
              <div class="copi-card-title">
                <span>Compare Sessions (Base → Target)</span>
                <span class="copi-badge amber">{diffReport.totalChanges} changes</span>
              </div>
              <div class="copi-form-grid">
                <label class="copi-field">
                  <span class="copi-label">Base Snapshot</span>
                  <select class="copi-select" value={diffBaseId} onChange={(e) => setDiffBaseId((e.target as HTMLSelectElement).value)}>
                    <option value="live">Current Live Session</option>
                    {flowBaseline && <option value="baseline">Captured Flow Baseline ({new Date(flowBaseline.createdAt).toLocaleTimeString()})</option>}
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.domain})</option>
                    ))}
                  </select>
                </label>
                <label class="copi-field">
                  <span class="copi-label">Target Snapshot</span>
                  <select class="copi-select" value={diffTargetId || (flowBaseline ? 'live' : profiles[0]?.id || 'live')} onChange={(e) => setDiffTargetId((e.target as HTMLSelectElement).value)}>
                    <option value="live">Current Live Session</option>
                    {flowBaseline && <option value="baseline">Captured Flow Baseline ({new Date(flowBaseline.createdAt).toLocaleTimeString()})</option>}
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>{p.name} ({p.domain})</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {diffReport.totalChanges === 0 ? (
              <div class="copi-empty">Both snapshots are identical.</div>
            ) : (
              (
                [
                  ['Cookies', diffReport.cookies],
                  ['localStorage', diffReport.localStorage],
                  ['sessionStorage', diffReport.sessionStorage],
                ] as const
              )
                .filter(([, list]) => list.length > 0)
                .map(([label, list]) => (
                  <div key={label} class="copi-card">
                    <div class="copi-card-title"><span>{label} ({list.length})</span></div>
                    {list.map((d) => (
                      <div key={d.key} style={{ marginBottom: '8px', paddingBottom: '8px', borderBottom: '1px solid var(--md-outline-variant)' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
                          <span class={`copi-badge ${d.status === 'added' ? 'green' : d.status === 'removed' ? 'red' : 'amber'}`}>
                            {d.status.toUpperCase()}
                          </span>
                          <span style={{ fontFamily: 'var(--md-mono)', fontSize: '12px', fontWeight: 600 }}>{d.key}</span>
                        </div>
                        {d.before !== null && <div class="copi-diff-del" style={{ marginBottom: '4px' }}>- {d.before}</div>}
                        {d.after !== null && <div class="copi-diff-add">+ {d.after}</div>}
                      </div>
                    ))}
                  </div>
                ))
            )}
          </div>
        )}

        {subTab === 'export' && (
          <div class="copi-card">
            <div class="copi-card-title">
              <span>Export Format ({cookies.length} cookies)</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button
                  type="button"
                  class="copi-btn primary sm"
                  onClick={() => onCopy(encryptedPreview ?? exportedRaw, 'Export copied')}
                >
                  <CopyIcon /> {dict.copy}
                </button>
                <button type="button" class="copi-btn sm" onClick={handleDownloadExport}>
                  Download
                </button>
              </div>
            </div>

            <div class="copi-subtabs" style={{ marginBottom: '10px' }}>
              {(
                [
                  ['copi-bundle', 'Bundle'],
                  ['json', 'JSON'],
                  ['netscape', 'cookies.txt'],
                  ['header', 'Header'],
                  ['curl', 'cURL'],
                  ['python', 'Python'],
                  ['playwright', 'Playwright'],
                  ['puppeteer', 'Puppeteer'],
                  ['go', 'Go'],
                  ['powershell', 'PowerShell'],
                ] as Array<[ExportFormat, string]>
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  class={`copi-subtab ${exportFmt === id ? 'active' : ''}`}
                  onClick={() => { setExportFmt(id); setEncryptedPreview(null); }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
              <input
                class="copi-input"
                type="password"
                style={{ flex: 1, minWidth: '180px' }}
                placeholder="Optional AES-256-GCM passphrase for mobile ↔ desktop transfer…"
                value={exportPassphrase}
                onInput={(e) => setExportPassphrase((e.target as HTMLInputElement).value)}
              />
              <button
                type="button"
                class="copi-btn sm"
                disabled={exportPassphrase.length < 4}
                onClick={handleEncryptExport}
              >
                Encrypt &amp; Copy
              </button>
              {encryptedPreview && (
                <button type="button" class="copi-btn sm" onClick={() => setEncryptedPreview(null)}>
                  Show Plain
                </button>
              )}
            </div>

            <pre class="copi-pre" style={{ maxHeight: '320px' }}>
              {encryptedPreview ?? exportedRaw}
            </pre>
          </div>
        )}

        {subTab === 'import' && (
          <div class="copi-card">
            <div class="copi-card-title">
              <span>Universal Import (JSON / cookies.txt / Cookie Header / Full cURL / Encrypted Bundle)</span>
              <div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".json,.txt,.curl,.sh,.copi"
                  style={{ display: 'none' }}
                  onChange={handleLoadImportFile}
                />
                <button
                  type="button"
                  class="copi-btn sm"
                  onClick={() => fileInputRef.current?.click()}
                >
                  Load File
                </button>
              </div>
            </div>
            <textarea
              class="copi-textarea"
              style={{ minHeight: '160px', marginBottom: '10px' }}
              placeholder="Paste EditThisCookie JSON, Netscape cookies.txt, Cookie: a=1; b=2, a full curl '...' command, or Copi Session Bundle…"
              value={importText}
              onInput={(e) => setImportText((e.target as HTMLTextAreaElement).value)}
            />
            {importPreview && (
              <div style={{ marginBottom: '10px' }}>
                <span class={`copi-badge ${importPreview.kind === 'ok' ? 'green' : importPreview.kind === 'encrypted' ? 'violet' : 'amber'}`}>
                  {importPreview.label}
                </span>
              </div>
            )}
            <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                class="copi-input"
                type="password"
                style={{ flex: 1, minWidth: '180px' }}
                placeholder="Passphrase (only for AES-GCM encrypted bundles)"
                value={importPassphrase}
                onInput={(e) => setImportPassphrase((e.target as HTMLInputElement).value)}
              />
              <label class="copi-check">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting((e.target as HTMLInputElement).checked)}
                />
                {dict.replaceExisting}
              </label>
              <button type="button" class="copi-btn primary" disabled={busy} onClick={handleImport}>
                {dict.importNow}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
