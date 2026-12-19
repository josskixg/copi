import type { JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { isAuthCookieName } from '../../core/cookie-utils';
import {
  decodeShareString, decryptBundlePayload, encodeShareString,
  encryptBundleText, inspectShareString, isEncryptedPayload,
} from '../../core/crypto';
import {
  type ExportFormat, exportCookieHeader, exportCurlSnippet, exportEditThisCookieJson,
  exportGoNetHttpSnippet, exportNetscapeCookiesTxt, exportPlaywrightSnippet,
  exportPowerShellSnippet, exportPuppeteerSnippet, exportPythonRequestsSnippet,
  exportSessionBundle, exportSetCookieHeaders, parseImportText,
} from '../../core/formats';
import type { I18nDict } from '../../core/i18n';
import type { CookieItem, SessionProfile, StorageEntry } from '../../types';
import { CopyIcon, LinkIcon, PlusIcon, TrashIcon } from '../icons';
import { VaultDiffPane } from './VaultDiffPane';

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

const EXPORT_FORMATS: ReadonlyArray<readonly [ExportFormat, string]> = [
  ['copi-bundle', 'Bundle'], ['json', 'JSON'], ['netscape', 'cookies.txt'],
  ['header', 'Header'], ['set-cookie', 'Set-Cookie'], ['curl', 'cURL'],
  ['python', 'Python'], ['playwright', 'Playwright'], ['puppeteer', 'Puppeteer'],
  ['go', 'Go'], ['powershell', 'PowerShell'],
];

const EXPORT_BUILDERS: Record<Exclude<ExportFormat, 'copi-bundle'>, (c: CookieItem[], url: string) => string> = {
  json: (c) => exportEditThisCookieJson(c), netscape: (c) => exportNetscapeCookiesTxt(c),
  header: (c) => exportCookieHeader(c), 'set-cookie': (c) => exportSetCookieHeaders(c),
  curl: exportCurlSnippet, python: exportPythonRequestsSnippet,
  playwright: (c) => exportPlaywrightSnippet(c), puppeteer: exportPuppeteerSnippet,
  go: exportGoNetHttpSnippet, powershell: exportPowerShellSnippet,
};

const EXPORT_EXT: Partial<Record<ExportFormat, string>> = {
  netscape: 'cookies.txt', python: 'py', go: 'go', powershell: 'ps1',
  playwright: 'js', puppeteer: 'js', curl: 'sh', header: 'txt', 'set-cookie': 'txt',
};

const errText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

export function VaultTab({
  adapter, dict, profiles, cookies, localEntries, sessionEntries,
  currentOrigin, currentDomain, currentUrl, selectedTabId,
  flowBaseline = null, jumpToDiffSeq = 0, onCaptureBaseline, onClearBaseline,
  onRefresh, onNotify, onCopy,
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
  const [diffBaseId, setDiffBaseId] = useState<string>('live');
  const [diffTargetId, setDiffTargetId] = useState<string>('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const openDiff = (baseId: string, targetId: string) => {
    setDiffBaseId(baseId);
    setDiffTargetId(targetId);
    setSubTab('diff');
  };

  useEffect(() => {
    if (jumpToDiffSeq > 0 && flowBaseline) openDiff('baseline', 'live');
  }, [jumpToDiffSeq, flowBaseline]);

  const localMap = useMemo(() => Object.fromEntries(localEntries.map((e) => [e.key, e.value])), [localEntries]);
  const sessionMap = useMemo(() => Object.fromEntries(sessionEntries.map((e) => [e.key, e.value])), [sessionEntries]);
  const liveSnapshot = useMemo(
    () => ({ cookies, localStorage: localMap, sessionStorage: sessionMap }),
    [cookies, localMap, sessionMap],
  );

  const exportedRaw = useMemo(() => {
    if (exportFmt !== 'copi-bundle') return EXPORT_BUILDERS[exportFmt](cookies, currentUrl);
    return exportSessionBundle({
      origin: currentOrigin, domain: currentDomain, cookies, localStorage: localMap, sessionStorage: sessionMap,
    });
  }, [exportFmt, cookies, currentUrl, currentOrigin, currentDomain, localMap, sessionMap]);

  const handleSaveProfile = async () => {
    const name = profileName.trim() || `${currentDomain} (${new Date().toLocaleTimeString()})`;
    setBusy(true);
    try {
      const now = Date.now();
      await adapter.saveProfile({
        id: `prof-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name, origin: currentOrigin, domain: currentDomain, createdAt: now, updatedAt: now,
        cookies, localStorage: localMap, sessionStorage: sessionMap,
      });
      setProfileName('');
      await onRefresh();
      onNotify(`Saved profile "${name}" (${cookies.length} cookies).`);
    } catch (err) {
      onNotify(`Save failed: ${errText(err)}`);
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
        const { name, value, domain, path, secure, httpOnly, sameSite, expirationDate, storeId, partitionKey } = c;
        await adapter.setCookie({ name, value, domain, path, secure, httpOnly, sameSite, expirationDate, storeId, partitionKey });
      }
      for (const area of ['localStorage', 'sessionStorage'] as const) {
        await adapter.clearStorage(area, selectedTabId);
        for (const [k, v] of Object.entries(profile[area])) {
          await adapter.setStorageItem(area, k, v, selectedTabId);
        }
      }
      await onRefresh();
      onNotify(`Applied "${profile.name}". Reload the page if needed.`);
    } catch (err) {
      onNotify(`Switch failed: ${errText(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleEncryptExport = async () => {
    try {
      const serialized = JSON.stringify(await encryptBundleText(exportedRaw, exportPassphrase), null, 2);
      setEncryptedPreview(serialized);
      onCopy(serialized, 'Encrypted AES-GCM bundle copied');
    } catch (err) {
      onNotify(errText(err));
    }
  };

  const handleCopyShareString = async () => {
    try {
      const share = await encodeShareString(exportedRaw, exportPassphrase);
      setEncryptedPreview(share);
      const label = exportPassphrase.trim() ? 'Encrypted Share String (copi1e:) copied' : 'Compact Share String (copi1:) copied';
      onCopy(share, label);
    } catch (err) {
      onNotify(errText(err));
    }
  };

  const importPreview = useMemo(() => {
    const raw = importText.trim();
    if (!raw) return null;
    const shareInfo = inspectShareString(raw);
    if (shareInfo) {
      return shareInfo.encrypted
        ? { kind: 'encrypted' as const, label: 'Encrypted Copi Share String (copi1e:) detected. Enter passphrase to import.' }
        : { kind: 'ok' as const, label: 'Compressed Copi Share String (copi1:) detected, ready to import.' };
    }
    if (raw.startsWith('{')) {
      try {
        if (isEncryptedPayload(JSON.parse(raw))) {
          return { kind: 'encrypted' as const, label: 'AES-256-GCM encrypted bundle detected. Enter passphrase to import.' };
        }
      } catch { /* Fall through to general parser */ }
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
      setImportText(await file.text());
      onNotify(`Loaded "${file.name}" (${file.size} B).`);
    } catch (err) {
      onNotify(`File read failed: ${errText(err)}`);
    }
  };

  const handleDownloadExport = () => {
    const content = encryptedPreview ?? exportedRaw;
    const ext = encryptedPreview ? 'copi.enc.json' : (EXPORT_EXT[exportFmt] ?? 'json');
    const url = URL.createObjectURL(new Blob([content], { type: 'text/plain;charset=utf-8' }));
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
      if (inspectShareString(textToParse)) {
        textToParse = await decodeShareString(textToParse, importPassphrase);
      } else if (textToParse.startsWith('{')) {
        let maybeObj: unknown = null;
        try { maybeObj = JSON.parse(textToParse); } catch { maybeObj = null; }
        if (isEncryptedPayload(maybeObj)) {
          textToParse = await decryptBundlePayload(maybeObj, importPassphrase);
        }
      }

      const parsed = parseImportText(textToParse, currentDomain);
      if (replaceExisting) await adapter.clearCookies(currentDomain);

      let okCount = 0;
      let failedCount = 0;
      for (const c of parsed.cookies) {
        try { await adapter.setCookie(c); okCount++; } catch { failedCount++; }
      }

      let storageCount = 0;
      for (const area of ['localStorage', 'sessionStorage'] as const) {
        for (const [k, v] of Object.entries(parsed[area] ?? {})) {
          await adapter.setStorageItem(area, k, String(v), selectedTabId);
          storageCount++;
        }
      }

      await onRefresh();
      const extra =
        parsed.kind === 'curl' && parsed.curlMeta
          ? ` (${parsed.curlMeta.method} ${parsed.curlMeta.url || currentDomain})`
          : storageCount > 0 ? `, ${storageCount} storage keys` : '';
      const failNote = failedCount > 0 ? `, ${failedCount} failed` : '';
      onNotify(`Imported (${parsed.kind}): ${okCount} cookies${failNote}${extra}.`);
    } catch (err) {
      onNotify(`Import failed: ${errText(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const copyProfileJson = (p: SessionProfile) =>
    onCopy(
      exportSessionBundle({
        origin: p.origin, domain: p.domain, cookies: p.cookies,
        localStorage: p.localStorage, sessionStorage: p.sessionStorage,
      }),
      'Profile JSON copied',
    );

  const subTabs: ReadonlyArray<readonly [VaultSubTab, string]> = [
    ['profiles', `Profiles (${profiles.length})`],
    ['diff', 'Session Diff'],
    ['export', 'Export & Encrypt'],
    ['import', 'Import / cURL'],
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        <div class="copi-subtabs">
          {subTabs.map(([id, label]) => (
            <button
              key={id}
              type="button"
              class={`copi-subtab ${subTab === id ? 'active' : ''}`}
              onClick={() => { setSubTab(id); if (id === 'export') setEncryptedPreview(null); }}
            >
              {label}
            </button>
          ))}
        </div>
        {onCaptureBaseline && (
          <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
            {flowBaseline ? (
              <>
                <button type="button" class="copi-btn primary sm" onClick={() => openDiff('baseline', 'live')}>
                  Show Flow Diff
                </button>
                {onClearBaseline && <button type="button" class="copi-btn sm" onClick={onClearBaseline}>Clear Baseline</button>}
              </>
            ) : (
              <button type="button" class="copi-btn sm" onClick={onCaptureBaseline}>Capture Flow</button>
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
                {profiles.length >= 2 && (
                  <button type="button" class="copi-btn sm" onClick={() => openDiff(profiles[0].id, profiles[1].id)}>
                    Compare 2 Profiles
                  </button>
                )}
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <input
                  class="copi-input" style={{ flex: 1, minWidth: '180px' }}
                  placeholder="Profile name (e.g. Main, Admin, Alt Account)…"
                  value={profileName} onInput={(e) => setProfileName((e.target as HTMLInputElement).value)}
                />
                <button type="button" class="copi-btn primary" disabled={busy} onClick={handleSaveProfile}>
                  <PlusIcon /> Snapshot ({cookies.length}C / {localEntries.length}L / {sessionEntries.length}S)
                </button>
              </div>
            </div>

            {profiles.length === 0 ? (
              <div class="copi-empty">{dict.profilesEmpty}</div>
            ) : (
              profiles.map((p) => (
                <div key={p.id} class="copi-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '13.5px' }}>{p.name}</div>
                      <div style={{ fontSize: '11.5px', color: 'var(--md-on-surface-muted)', fontFamily: 'var(--md-mono)' }}>
                        {p.domain} · {p.cookies.length} cookies · {Object.keys(p.localStorage).length} local · {Object.keys(p.sessionStorage).length} session
                      </div>
                      <div class="copi-row-badges" style={{ marginTop: '4px' }}>
                        {p.cookies.some((c) => c.httpOnly) && <span class="copi-badge amber">{p.cookies.filter((c) => c.httpOnly).length} HttpOnly</span>}
                        {p.cookies.some((c) => isAuthCookieName(c.name)) && <span class="copi-badge violet">{p.cookies.filter((c) => isAuthCookieName(c.name)).length} Auth</span>}
                        {p.cookies.some((c) => c.partitionKey) && <span class="copi-badge sky">CHIPS</span>}
                      </div>
                    </div>
                    <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px' }}>
                      <button type="button" class="copi-btn primary sm" disabled={busy} onClick={() => handleApplyProfile(p)}>Apply</button>
                      <button type="button" class="copi-btn sm" onClick={() => openDiff('live', p.id)}>Diff</button>
                      <button type="button" class="copi-btn sm" aria-label="Copy profile JSON" onClick={() => copyProfileJson(p)}>
                        <CopyIcon />
                      </button>
                      <button
                        type="button" class="copi-btn danger sm" aria-label="Delete profile"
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
          <VaultDiffPane
            profiles={profiles} liveSnapshot={liveSnapshot} flowBaseline={flowBaseline}
            diffBaseId={diffBaseId} diffTargetId={diffTargetId}
            onBaseChange={setDiffBaseId} onTargetChange={setDiffTargetId}
            onCopy={onCopy}
          />
        )}

        {subTab === 'export' && (
          <div class="copi-card">
            <div class="copi-card-title">
              <span>Export Format ({cookies.length} cookies)</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <button type="button" class="copi-btn primary sm" onClick={() => onCopy(encryptedPreview ?? exportedRaw, 'Export copied')}>
                  <CopyIcon /> {dict.copy}
                </button>
                <button type="button" class="copi-btn sm" onClick={handleCopyShareString} title="Compress into a single-line copi1: share string">
                  <LinkIcon /> Share
                </button>
                <button type="button" class="copi-btn sm" onClick={handleDownloadExport}>Download</button>
              </div>
            </div>

            <div class="copi-subtabs" style={{ marginBottom: '10px' }}>
              {EXPORT_FORMATS.map(([id, label]) => (
                <button
                  key={id} type="button" class={`copi-subtab ${exportFmt === id ? 'active' : ''}`}
                  onClick={() => { setExportFmt(id); setEncryptedPreview(null); }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
              <input
                class="copi-input" type="password" style={{ flex: 1, minWidth: '180px' }}
                placeholder="Optional AES-256-GCM passphrase for mobile ↔ desktop transfer…"
                value={exportPassphrase} onInput={(e) => setExportPassphrase((e.target as HTMLInputElement).value)}
              />
              <button type="button" class="copi-btn sm" disabled={exportPassphrase.length < 4} onClick={handleEncryptExport}>
                Encrypt &amp; Copy
              </button>
              {encryptedPreview && (
                <button type="button" class="copi-btn sm" onClick={() => setEncryptedPreview(null)}>Show Plain</button>
              )}
            </div>

            <pre class="copi-pre" style={{ maxHeight: '320px' }}>{encryptedPreview ?? exportedRaw}</pre>
          </div>
        )}

        {subTab === 'import' && (
          <div class="copi-card">
            <div class="copi-card-title">
              <span>Universal Import (JSON / cookies.txt / Cookie Header / Full cURL / Encrypted Bundle)</span>
              <div>
                <input
                  ref={fileInputRef} type="file" accept=".json,.txt,.curl,.sh,.copi"
                  style={{ display: 'none' }} onChange={handleLoadImportFile}
                />
                <button type="button" class="copi-btn sm" onClick={() => fileInputRef.current?.click()}>Load File</button>
              </div>
            </div>
            <textarea
              class="copi-textarea" style={{ minHeight: '160px', marginBottom: '10px' }}
              placeholder="Paste EditThisCookie JSON, Netscape cookies.txt, Cookie: a=1; b=2, a full curl '...' command, or Copi Session Bundle…"
              value={importText} onInput={(e) => setImportText((e.target as HTMLTextAreaElement).value)}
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
                class="copi-input" type="password" style={{ flex: 1, minWidth: '180px' }}
                placeholder="Passphrase (only for AES-GCM encrypted bundles)"
                value={importPassphrase} onInput={(e) => setImportPassphrase((e.target as HTMLInputElement).value)}
              />
              <label class="copi-check">
                <input
                  type="checkbox" checked={replaceExisting}
                  onChange={(e) => setReplaceExisting((e.target as HTMLInputElement).checked)}
                />
                {dict.replaceExisting}
              </label>
              <button type="button" class="copi-btn primary" disabled={busy} onClick={handleImport}>{dict.importNow}</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
