import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { decryptBundlePayload, encryptBundleText, isEncryptedPayload } from '../../core/crypto';
import {
  exportCookieHeader,
  exportCurlSnippet,
  exportEditThisCookieJson,
  exportNetscapeCookiesTxt,
  exportPythonRequestsSnippet,
  exportSessionBundle,
  type ExportFormat,
  parseImportText,
} from '../../core/formats';
import type { CookieItem, SessionProfile, StorageEntry } from '../../types';
import { CopyIcon, PlusIcon, TrashIcon } from '../icons';

interface VaultTabProps {
  adapter: CopiAdapter;
  profiles: SessionProfile[];
  cookies: CookieItem[];
  localEntries: StorageEntry[];
  sessionEntries: StorageEntry[];
  currentOrigin: string;
  currentDomain: string;
  currentUrl: string;
  selectedTabId?: number;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
  onCopy: (text: string, label?: string) => void;
}

type VaultSubTab = 'profiles' | 'export' | 'import';

export function VaultTab({
  adapter,
  profiles,
  cookies,
  localEntries,
  sessionEntries,
  currentOrigin,
  currentDomain,
  currentUrl,
  selectedTabId,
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
      onNotify(`Profil "${name}" disimpan (${cookies.length} cookie).`);
    } catch (err) {
      onNotify(`Gagal simpan profil: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleApplyProfile = async (profile: SessionProfile) => {
    if (!confirm(`Terapkan profil "${profile.name}"? Cookie & storage saat ini akan ditimpa.`)) return;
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
      onNotify(`Profil "${profile.name}" diterapkan. Reload halaman bila perlu.`);
    } catch (err) {
      onNotify(`Gagal switch profil: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleEncryptExport = async () => {
    try {
      const payload = await encryptBundleText(exportedRaw, exportPassphrase);
      const serialized = JSON.stringify(payload, null, 2);
      setEncryptedPreview(serialized);
      onCopy(serialized, 'Encrypted AES-GCM bundle copied!');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : String(err));
    }
  };

  const handleDownloadExport = () => {
    const content = encryptedPreview ?? exportedRaw;
    const ext =
      encryptedPreview
        ? 'copi.enc.json'
        : exportFmt === 'netscape'
          ? 'cookies.txt'
          : exportFmt === 'python'
            ? 'py'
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
    onNotify('File ekspor diunduh.');
  };

  const handleImport = async () => {
    if (!importText.trim()) {
      onNotify('Tempel data impor terlebih dahulu.');
      return;
    }
    setBusy(true);
    try {
      let textToParse = importText.trim();
      if (textToParse.startsWith('{')) {
        try {
          const maybeObj = JSON.parse(textToParse);
          if (isEncryptedPayload(maybeObj)) {
            textToParse = await decryptBundlePayload(maybeObj, importPassphrase);
          }
        } catch (err) {
          if (err instanceof Error && err.message.includes('passphrase')) throw err;
          // Let parseImportText handle plain parse errors
        }
      }

      const parsed = parseImportText(textToParse, currentDomain);
      if (replaceExisting) {
        await adapter.clearCookies(currentDomain);
      }

      let okCount = 0;
      for (const c of parsed.cookies) {
        try {
          await adapter.setCookie(c);
          okCount++;
        } catch {
          // Continue applying remaining cookies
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
      onNotify(`Impor sukses (${parsed.kind}): ${okCount} cookie${storageCount > 0 ? `, ${storageCount} storage key` : ''}.`);
    } catch (err) {
      onNotify(`Impor gagal: ${err instanceof Error ? err.message : String(err)}`);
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
            Session Profiles ({profiles.length})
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
            Universal Import
          </button>
        </div>
      </div>

      <div style={{ flex: 1, overflowY: 'auto', padding: '10px 12px' }}>
        {subTab === 'profiles' && (
          <div>
            <div class="copi-card">
              <div class="copi-card-title">
                <span>Simpan Snapshot Sesi Saat Ini ({currentDomain})</span>
              </div>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                <input
                  class="copi-input"
                  style={{ flex: 1, minWidth: '180px' }}
                  placeholder="Nama profil (mis. Akun Utama, Admin, Testing)…"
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
                Belum ada profil tersimpan. Simpan snapshot akun di atas untuk 1-klik pindah akun kapan saja.
              </div>
            ) : (
              profiles.map((p) => (
                <div key={p.id} class="copi-card">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '13px' }}>{p.name}</div>
                      <div style={{ fontSize: '11px', color: 'var(--text-2)', fontFamily: 'var(--mono)' }}>
                        {p.domain} · {p.cookies.length} cookies · {Object.keys(p.localStorage).length} local · {Object.keys(p.sessionStorage).length} session
                      </div>
                    </div>
                    <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px' }}>
                      <button
                        type="button"
                        class="copi-btn primary sm"
                        disabled={busy}
                        onClick={() => handleApplyProfile(p)}
                      >
                        Switch / Apply
                      </button>
                      <button
                        type="button"
                        class="copi-btn sm"
                        onClick={() =>
                          onCopy(
                            exportSessionBundle({
                              origin: p.origin,
                              domain: p.domain,
                              cookies: p.cookies,
                              localStorage: p.localStorage,
                              sessionStorage: p.sessionStorage,
                            }),
                            'Profil JSON disalin',
                          )
                        }
                      >
                        <CopyIcon />
                      </button>
                      <button
                        type="button"
                        class="copi-btn danger sm"
                        onClick={async () => {
                          await adapter.deleteProfile(p.id);
                          await onRefresh();
                          onNotify(`Profil "${p.name}" dihapus.`);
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

        {subTab === 'export' && (
          <div>
            <div class="copi-card">
              <div class="copi-card-title">
                <span>Format Ekspor ({cookies.length} cookies)</span>
                <div style={{ display: 'flex', gap: '5px' }}>
                  <button
                    type="button"
                    class="copi-btn primary sm"
                    onClick={() => onCopy(encryptedPreview ?? exportedRaw, 'Ekspor disalin ke clipboard')}
                  >
                    <CopyIcon /> Copy
                  </button>
                  <button type="button" class="copi-btn sm" onClick={handleDownloadExport}>
                    Download
                  </button>
                </div>
              </div>

              <div class="copi-subtabs" style={{ marginBottom: '10px', flexWrap: 'wrap' }}>
                {(
                  [
                    ['copi-bundle', 'Copi Bundle (.json)'],
                    ['json', 'EditThisCookie JSON'],
                    ['netscape', 'cookies.txt'],
                    ['header', 'Cookie: Header'],
                    ['curl', 'cURL'],
                    ['python', 'Python requests'],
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

              <div style={{ display: 'flex', gap: '6px', marginBottom: '10px', flexWrap: 'wrap' }}>
                <input
                  class="copi-input"
                  type="password"
                  style={{ flex: 1, minWidth: '180px' }}
                  placeholder="Opsional: Passphrase AES-256-GCM untuk transfer aman HP ↔ PC…"
                  value={exportPassphrase}
                  onInput={(e) => setExportPassphrase((e.target as HTMLInputElement).value)}
                />
                <button
                  type="button"
                  class="copi-btn sm"
                  disabled={exportPassphrase.length < 4}
                  onClick={handleEncryptExport}
                >
                  Encrypt &amp; Copy (AES-GCM)
                </button>
                {encryptedPreview && (
                  <button type="button" class="copi-btn sm" onClick={() => setEncryptedPreview(null)}>
                    Lihat Plain
                  </button>
                )}
              </div>

              <pre class="copi-pre" style={{ maxHeight: '300px' }}>
                {encryptedPreview ?? exportedRaw}
              </pre>
            </div>
          </div>
        )}

        {subTab === 'import' && (
          <div class="copi-card">
            <div class="copi-card-title">
              <span>Universal Import (Auto-detect JSON / cookies.txt / Cookie Header / Copi Encrypted Bundle)</span>
            </div>
            <textarea
              class="copi-textarea"
              style={{ minHeight: '160px', marginBottom: '8px' }}
              placeholder="Tempel EditThisCookie JSON, Netscape cookies.txt, Cookie: a=1; b=2, atau Copi Session Bundle (plain / terenkripsi)…"
              value={importText}
              onInput={(e) => setImportText((e.target as HTMLTextAreaElement).value)}
            />
            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                class="copi-input"
                type="password"
                style={{ flex: 1, minWidth: '180px' }}
                placeholder="Passphrase (hanya jika bundle terenkripsi AES-GCM)"
                value={importPassphrase}
                onInput={(e) => setImportPassphrase((e.target as HTMLInputElement).value)}
              />
              <label class="copi-check">
                <input
                  type="checkbox"
                  checked={replaceExisting}
                  onChange={(e) => setReplaceExisting((e.target as HTMLInputElement).checked)}
                />
                Hapus cookie lama dulu
              </label>
              <button type="button" class="copi-btn primary" disabled={busy} onClick={handleImport}>
                Import Sekarang
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
