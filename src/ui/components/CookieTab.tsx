import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { decodeJwt } from '../../core/decoders';
import type { CookieItem, CookieMutationInput, DomainSummary, FreezeRule, SameSiteMode } from '../../types';
import { CopyIcon, LockIcon, PlusIcon, RefreshIcon, TrashIcon } from '../icons';
import { ValueInspector } from './ValueInspector';

interface CookieTabProps {
  adapter: CopiAdapter;
  cookies: CookieItem[];
  domains: DomainSummary[];
  selectedDomain: string;
  currentDomain: string;
  freezeRules: FreezeRule[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onDomainChange: (dom: string) => void;
  onRefresh: () => Promise<void>;
  onToggleFreeze: (cookie: CookieItem) => Promise<void>;
  onNotify: (msg: string) => void;
  onCopy: (text: string, label?: string) => void;
}

type CookieFilter = 'all' | 'httpOnly' | 'secure' | 'jwt' | 'frozen';

const EMPTY_FORM: CookieMutationInput = {
  name: '',
  value: '',
  domain: '',
  path: '/',
  secure: false,
  httpOnly: false,
  sameSite: 'lax',
};

export function CookieTab({
  adapter,
  cookies,
  domains,
  selectedDomain,
  currentDomain,
  freezeRules,
  searchQuery,
  onSearchChange,
  onDomainChange,
  onRefresh,
  onToggleFreeze,
  onNotify,
  onCopy,
}: CookieTabProps): JSX.Element {
  const [filter, setFilter] = useState<CookieFilter>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<CookieMutationInput | null>(null);
  const [expHours, setExpHours] = useState<string>('24');
  const [busy, setBusy] = useState(false);

  const isCookieFrozen = (c: CookieItem) =>
    freezeRules.some((r) => r.enabled && r.target === 'cookie' && r.key === c.name);

  const cookieId = (c: CookieItem) => `${c.domain}|${c.path}|${c.name}|${c.storeId ?? ''}`;

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cookies.filter((c) => {
      if (filter === 'httpOnly' && !c.httpOnly) return false;
      if (filter === 'secure' && !c.secure) return false;
      if (filter === 'jwt' && !decodeJwt(c.value)) return false;
      if (filter === 'frozen' && !isCookieFrozen(c)) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.value.toLowerCase().includes(q) ||
        c.domain.toLowerCase().includes(q)
      );
    });
  }, [cookies, searchQuery, filter, freezeRules]);

  const selectedCookie = useMemo(() => {
    if (!filtered.length) return null;
    if (selectedKey) {
      const found = filtered.find((c) => cookieId(c) === selectedKey);
      if (found) return found;
    }
    return filtered[0];
  }, [filtered, selectedKey]);

  const startNew = () => {
    setEditing({
      ...EMPTY_FORM,
      domain: selectedDomain && selectedDomain !== '*' ? selectedDomain : currentDomain,
      secure: typeof location !== 'undefined' && location.protocol === 'https:',
    });
    setExpHours('24');
  };

  const startEdit = (c: CookieItem) => {
    setEditing({
      name: c.name,
      value: c.value,
      domain: c.domain,
      path: c.path || '/',
      secure: Boolean(c.secure),
      httpOnly: Boolean(c.httpOnly),
      sameSite: c.sameSite || 'unspecified',
      expirationDate: c.expirationDate,
    });
    if (c.expirationDate) {
      const hrs = Math.max(1, Math.round((c.expirationDate - Date.now() / 1000) / 3600));
      setExpHours(String(hrs));
    } else {
      setExpHours('');
    }
  };

  const handleSave = async () => {
    if (!editing || !editing.name.trim()) {
      onNotify('Nama cookie wajib diisi.');
      return;
    }
    setBusy(true);
    try {
      const hoursNum = Number(expHours);
      const expirationDate =
        expHours.trim() !== '' && Number.isFinite(hoursNum) && hoursNum > 0
          ? Math.floor(Date.now() / 1000 + hoursNum * 3600)
          : undefined;
      await adapter.setCookie({
        ...editing,
        name: editing.name.trim(),
        expirationDate,
      });
      setEditing(null);
      await onRefresh();
      onNotify(`Cookie "${editing.name.trim()}" disimpan.`);
    } catch (err) {
      onNotify(`Gagal simpan: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (c: CookieItem) => {
    setBusy(true);
    try {
      await adapter.deleteCookie(c);
      await onRefresh();
      onNotify(`Cookie "${c.name}" dihapus.`);
    } catch (err) {
      onNotify(`Gagal hapus: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleClearDomain = async () => {
    const label = selectedDomain === '*' ? 'SEMUA domain' : selectedDomain || currentDomain;
    if (!confirm(`Hapus semua ${filtered.length} cookie di ${label}?`)) return;
    setBusy(true);
    try {
      for (const c of filtered) {
        await adapter.deleteCookie(c);
      }
      await onRefresh();
      onNotify(`${filtered.length} cookie dihapus.`);
    } catch (err) {
      onNotify(`Gagal bulk delete: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        {adapter.capabilities.canCrossOriginCookies && (
          <select
            class="copi-select"
            value={selectedDomain}
            onChange={(e) => onDomainChange((e.target as HTMLSelectElement).value)}
            title="Pilih domain target (God Mode lintas-domain)"
            style={{ maxWidth: '210px' }}
          >
            <option value="*">All Domains ({domains.reduce((s, d) => s + d.count, 0)})</option>
            {domains.map((d) => (
              <option key={d.domain} value={d.domain}>
                {d.domain} ({d.count}{d.httpOnlyCount > 0 ? `, ${d.httpOnlyCount} HttpOnly` : ''})
              </option>
            ))}
          </select>
        )}

        <input
          class="copi-input copi-search"
          type="text"
          placeholder="Cari nama, value, domain… (Ctrl+K)"
          value={searchQuery}
          onInput={(e) => onSearchChange((e.target as HTMLInputElement).value)}
        />

        <div class="copi-subtabs">
          {(['all', 'httpOnly', 'secure', 'jwt', 'frozen'] as CookieFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              class={`copi-subtab ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f === 'all' ? 'All' : f === 'httpOnly' ? 'HttpOnly' : f === 'secure' ? 'Secure' : f === 'jwt' ? 'JWT' : 'Frozen'}
            </button>
          ))}
        </div>

        <button type="button" class="copi-btn primary sm" onClick={startNew}>
          <PlusIcon /> Add
        </button>
        <button type="button" class="copi-btn sm" onClick={() => onRefresh()} title="Refresh cookies">
          <RefreshIcon />
        </button>
        <button
          type="button"
          class="copi-btn danger sm"
          disabled={filtered.length === 0 || busy}
          onClick={handleClearDomain}
          title="Hapus semua cookie yang tampil"
        >
          <TrashIcon /> Clear ({filtered.length})
        </button>
      </div>

      {!adapter.capabilities.canReadHttpOnly && (
        <div
          style={{
            padding: '5px 10px',
            fontSize: '11px',
            background: 'var(--amber-soft)',
            color: 'var(--amber)',
            borderBottom: '1px solid var(--border)',
          }}
        >
          Mode {adapter.capabilities.label}: menampilkan cookie current-origin non-HttpOnly. Untuk akses lintas-domain &amp; HttpOnly, pakai Extension MV3 atau Userscript dengan GM_cookie.
        </div>
      )}

      <div class="copi-split">
        <div class="copi-list-pane">
          {filtered.length === 0 ? (
            <div class="copi-empty">
              Tidak ada cookie ditemukan. Klik <b>+ Add</b> untuk menambah cookie baru.
            </div>
          ) : (
            filtered.map((c) => {
              const id = cookieId(c);
              const frozen = isCookieFrozen(c);
              const jwt = decodeJwt(c.value);
              const isSelected = !editing && selectedCookie && cookieId(selectedCookie) === id;
              return (
                <div
                  key={id}
                  class={`copi-row ${isSelected ? 'selected' : ''}`}
                  onClick={() => {
                    setEditing(null);
                    setSelectedKey(id);
                  }}
                >
                  <div class="copi-row-top">
                    <span class="copi-row-name">{c.name}</span>
                    <span style={{ marginLeft: 'auto', fontSize: '10.5px', color: 'var(--text-2)' }}>
                      {c.domain}
                    </span>
                  </div>
                  <div class="copi-row-val">{c.value || '(empty)'}</div>
                  <div class="copi-row-badges">
                    {c.httpOnly && <span class="copi-badge amber">HttpOnly</span>}
                    {c.secure && <span class="copi-badge sky">Secure</span>}
                    {c.sameSite && c.sameSite !== 'unspecified' && (
                      <span class="copi-badge muted">SameSite:{c.sameSite}</span>
                    )}
                    {c.session && <span class="copi-badge muted">Session</span>}
                    {jwt && (
                      <span class={`copi-badge ${jwt.isExpired ? 'red' : 'violet'}`}>
                        JWT {jwt.isExpired ? 'Expired' : 'Valid'}
                      </span>
                    )}
                    {frozen && <span class="copi-badge sky">Frozen</span>}
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div class="copi-detail-pane">
          {editing ? (
            <div class="copi-card">
              <div class="copi-card-title">
                <span>{editing.name ? `Edit Cookie: ${editing.name}` : 'Cookie Baru'}</span>
                <button type="button" class="copi-btn sm" onClick={() => setEditing(null)}>
                  Batal
                </button>
              </div>
              <div class="copi-form-grid">
                <label class="copi-field">
                  <span class="copi-label">Name</span>
                  <input
                    class="copi-input"
                    value={editing.name}
                    onInput={(e) => setEditing({ ...editing, name: (e.target as HTMLInputElement).value })}
                    placeholder="session_id"
                  />
                </label>
                <label class="copi-field">
                  <span class="copi-label">Domain</span>
                  <input
                    class="copi-input"
                    value={editing.domain ?? ''}
                    onInput={(e) => setEditing({ ...editing, domain: (e.target as HTMLInputElement).value })}
                    placeholder="example.com"
                  />
                </label>
                <label class="copi-field full">
                  <span class="copi-label">Value</span>
                  <textarea
                    class="copi-textarea"
                    value={editing.value}
                    onInput={(e) => setEditing({ ...editing, value: (e.target as HTMLTextAreaElement).value })}
                  />
                </label>
                <label class="copi-field">
                  <span class="copi-label">Path</span>
                  <input
                    class="copi-input"
                    value={editing.path ?? '/'}
                    onInput={(e) => setEditing({ ...editing, path: (e.target as HTMLInputElement).value })}
                  />
                </label>
                <label class="copi-field">
                  <span class="copi-label">SameSite</span>
                  <select
                    class="copi-select"
                    value={editing.sameSite ?? 'unspecified'}
                    onChange={(e) =>
                      setEditing({ ...editing, sameSite: (e.target as HTMLSelectElement).value as SameSiteMode })
                    }
                  >
                    <option value="unspecified">Unspecified</option>
                    <option value="lax">Lax</option>
                    <option value="strict">Strict</option>
                    <option value="no_restriction">None (Secure)</option>
                  </select>
                </label>
                <label class="copi-field full">
                  <span class="copi-label">Expires dalam (jam — kosongkan untuk Session cookie)</span>
                  <input
                    class="copi-input"
                    type="number"
                    min="0"
                    value={expHours}
                    onInput={(e) => setExpHours((e.target as HTMLInputElement).value)}
                    placeholder="24"
                  />
                </label>
                <div class="copi-field full">
                  <div class="copi-checks">
                    <label class="copi-check">
                      <input
                        type="checkbox"
                        checked={Boolean(editing.secure)}
                        onChange={(e) => setEditing({ ...editing, secure: (e.target as HTMLInputElement).checked })}
                      />
                      Secure
                    </label>
                    <label class="copi-check">
                      <input
                        type="checkbox"
                        disabled={!adapter.capabilities.canReadHttpOnly}
                        checked={Boolean(editing.httpOnly)}
                        onChange={(e) => setEditing({ ...editing, httpOnly: (e.target as HTMLInputElement).checked })}
                      />
                      HttpOnly {!adapter.capabilities.canReadHttpOnly && '(Extension/GM only)'}
                    </label>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '10px' }}>
                <button type="button" class="copi-btn primary" disabled={busy} onClick={handleSave}>
                  Simpan Cookie
                </button>
              </div>
            </div>
          ) : selectedCookie ? (
            <div>
              <div class="copi-card">
                <div class="copi-card-title">
                  <span style={{ color: 'var(--accent)', textTransform: 'none', fontSize: '13px', fontFamily: 'var(--mono)' }}>
                    {selectedCookie.name}
                  </span>
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      class={`copi-btn sm ${isCookieFrozen(selectedCookie) ? 'primary' : ''}`}
                      onClick={() => onToggleFreeze(selectedCookie)}
                      title="Kunci cookie agar tidak bisa ditimpa/dihapus skrip web"
                    >
                      <LockIcon locked={isCookieFrozen(selectedCookie)} />
                      {isCookieFrozen(selectedCookie) ? 'Frozen' : 'Freeze'}
                    </button>
                    <button type="button" class="copi-btn sm" onClick={() => startEdit(selectedCookie)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      class="copi-btn sm"
                      onClick={() => onCopy(`${selectedCookie.name}=${selectedCookie.value}`, 'Cookie pair copied')}
                    >
                      <CopyIcon /> Pair
                    </button>
                    <button
                      type="button"
                      class="copi-btn danger sm"
                      disabled={busy}
                      onClick={() => handleDelete(selectedCookie)}
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </div>

                <div class="copi-kv-grid">
                  <span class="copi-kv-key">Domain</span>
                  <span class="copi-kv-val">{selectedCookie.domain}</span>
                  <span class="copi-kv-key">Path</span>
                  <span class="copi-kv-val">{selectedCookie.path}</span>
                  <span class="copi-kv-key">Flags</span>
                  <span class="copi-kv-val">
                    {[
                      selectedCookie.httpOnly ? 'HttpOnly' : null,
                      selectedCookie.secure ? 'Secure' : null,
                      selectedCookie.sameSite ? `SameSite=${selectedCookie.sameSite}` : null,
                      selectedCookie.hostOnly ? 'HostOnly' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ') || 'None'}
                  </span>
                  <span class="copi-kv-key">Expires</span>
                  <span class="copi-kv-val">
                    {selectedCookie.expirationDate
                      ? new Date(selectedCookie.expirationDate * 1000).toLocaleString()
                      : 'Session'}
                  </span>
                </div>
              </div>

              <ValueInspector value={selectedCookie.value} onCopy={onCopy} />
            </div>
          ) : (
            <div class="copi-empty">Pilih cookie di kiri untuk inspeksi, Auto-Decode, atau Freeze.</div>
          )}
        </div>
      </div>
    </div>
  );
}
