import type { JSX } from 'preact';
import { useMemo, useRef, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { auditCookies, estimateCookieHeaderBytes } from '../../core/audit';
import { decodeJwt, maskSecretValue } from '../../core/decoders';
import { exportCookieHeader, exportEditThisCookieJson, parseImportText } from '../../core/formats';
import type { I18nDict } from '../../core/i18n';
import { downloadTextFile } from '../../core/page-utils';
import type { CookieItem, CookieMutationInput, DomainSummary, FreezeRule, SameSiteMode } from '../../types';
import { CopyIcon, LockIcon, PlusIcon, RefreshIcon, TrashIcon } from '../icons';
import { ValueInspector } from './ValueInspector';

interface CookieTabProps {
  adapter: CopiAdapter;
  dict: I18nDict;
  cookies: CookieItem[];
  domains: DomainSummary[];
  selectedDomain: string;
  currentDomain: string;
  freezeRules: FreezeRule[];
  protectedDomains: string[];
  maskSecrets?: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onDomainChange: (dom: string) => void;
  onRefresh: () => Promise<void>;
  onToggleFreeze: (cookie: CookieItem) => Promise<void>;
  onToggleProtectDomain: (domain: string) => Promise<void>;
  onAutoBackup?: (reason: string) => Promise<void>;
  onNotify: (msg: string, undo?: { label: string; run: () => Promise<void> }) => void;
  onCopy: (text: string, label?: string) => void;
}

type CookieFilter = 'all' | 'httpOnly' | 'secure' | 'jwt' | 'expiring' | 'frozen' | 'audit';

function toMutationInput(c: CookieItem, override?: Partial<CookieMutationInput>): CookieMutationInput {
  return {
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    secure: c.secure,
    httpOnly: c.httpOnly,
    sameSite: c.sameSite,
    expirationDate: c.expirationDate,
    storeId: c.storeId,
    ...override,
  };
}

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
  dict,
  cookies,
  domains,
  selectedDomain,
  currentDomain,
  freezeRules,
  protectedDomains,
  maskSecrets = false,
  searchQuery,
  onSearchChange,
  onDomainChange,
  onRefresh,
  onToggleFreeze,
  onToggleProtectDomain,
  onAutoBackup,
  onNotify,
  onCopy,
}: CookieTabProps): JSX.Element {
  const [filter, setFilter] = useState<CookieFilter>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<CookieMutationInput | null>(null);
  const [expHours, setExpHours] = useState<string>('24');
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importReplace, setImportReplace] = useState(false);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const isCookieFrozen = (c: CookieItem) =>
    freezeRules.some((r) => r.enabled && r.target === 'cookie' && r.key === c.name);

  const cookieId = (c: CookieItem) => `${c.domain}|${c.path}|${c.name}|${c.storeId ?? ''}`;

  const activeDom = selectedDomain && selectedDomain !== '*' ? selectedDomain : currentDomain;
  const isDomProtected = protectedDomains.some(
    (p) => p.toLowerCase() === activeDom.replace(/^\./, '').toLowerCase(),
  );

  const isCookieProtected = (c: CookieItem) => {
    const clean = c.domain.replace(/^\./, '').toLowerCase();
    return protectedDomains.some((p) => {
      const np = p.replace(/^\./, '').toLowerCase();
      return np !== '' && (clean === np || clean.endsWith(`.${np}`));
    });
  };

  const auditReport = useMemo(() => auditCookies(cookies), [cookies]);
  const headerBytes = useMemo(() => estimateCookieHeaderBytes(cookies), [cookies]);

  const filtered = useMemo(() => {
    if (filter === 'audit') return cookies;
    const q = searchQuery.trim().toLowerCase();
    const nowSec = Date.now() / 1000;
    return cookies.filter((c) => {
      if (filter === 'httpOnly' && !c.httpOnly) return false;
      if (filter === 'secure' && !c.secure) return false;
      if (filter === 'jwt' && !decodeJwt(c.value)) return false;
      if (filter === 'expiring' && (!c.expirationDate || c.expirationDate - nowSec > 86400)) return false;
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

  const checkedCookies = useMemo(
    () => cookies.filter((c) => checkedIds.has(cookieId(c))),
    [cookies, checkedIds],
  );

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const startNew = () => {
    setEditing({
      ...EMPTY_FORM,
      domain: activeDom,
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

  const startClone = (c: CookieItem) => {
    setEditing({
      name: `${c.name}_copy`,
      value: c.value,
      domain: c.domain,
      path: c.path || '/',
      secure: Boolean(c.secure),
      httpOnly: Boolean(c.httpOnly),
      sameSite: c.sameSite || 'unspecified',
      expirationDate: c.expirationDate,
    });
    setExpHours(c.expirationDate ? String(Math.max(1, Math.round((c.expirationDate - Date.now() / 1000) / 3600))) : '24');
  };

  const handleExtendExpiry = async (targets: CookieItem[], days: number) => {
    setBusy(true);
    try {
      const exp = Math.floor(Date.now() / 1000 + days * 86400);
      for (const c of targets) {
        await adapter.setCookie(toMutationInput(c, { expirationDate: exp }));
      }
      await onRefresh();
      onNotify(`Extended ${targets.length} cookie(s) by +${days} days.`);
    } catch (err) {
      onNotify(`Extend failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleSave = async () => {
    if (!editing || !editing.name.trim()) {
      onNotify('Cookie name is required.');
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
      onNotify(`Saved "${editing.name.trim()}".`);
    } catch (err) {
      onNotify(`Save failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async (c: CookieItem) => {
    setBusy(true);
    try {
      const snapshot = { ...c };
      await adapter.deleteCookie(c);
      await onRefresh();
      onNotify(`Deleted "${c.name}".`, {
        label: dict.undo,
        run: async () => {
          await adapter.setCookie(toMutationInput(snapshot));
          await onRefresh();
          onNotify(`Restored "${snapshot.name}".`);
        },
      });
    } catch (err) {
      onNotify(`Delete failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleBulkDelete = async () => {
    const targets = checkedCookies;
    if (!targets.length) return;
    setBusy(true);
    try {
      const snapshots = targets.map((c) => ({ ...c }));
      for (const c of targets) await adapter.deleteCookie(c);
      setCheckedIds(new Set());
      await onRefresh();
      onNotify(`Deleted ${snapshots.length} selected cookies.`, {
        label: dict.undo,
        run: async () => {
          for (const s of snapshots) await adapter.setCookie(toMutationInput(s));
          await onRefresh();
          onNotify(`Restored ${snapshots.length} cookies.`);
        },
      });
    } finally {
      setBusy(false);
    }
  };

  const handleClearDomain = async () => {
    if (selectedDomain !== '*' && isDomProtected) {
      onNotify(`Domain "${activeDom}" is protected. Unprotect it first.`);
      return;
    }
    const deletable = filtered.filter((c) => !isCookieProtected(c));
    const skipped = filtered.length - deletable.length;
    if (deletable.length === 0) {
      onNotify(`All ${filtered.length} visible cookies belong to protected domains.`);
      return;
    }
    const label = selectedDomain === '*' ? 'ALL unprotected domains' : activeDom;
    const skipNote = skipped > 0 ? ` (${skipped} protected skipped)` : '';
    if (!confirm(`Delete ${deletable.length} cookies on ${label}${skipNote}?`)) return;
    setBusy(true);
    try {
      await onAutoBackup?.(`Before Clear (${label})`);
      const snapshots = deletable.map((c) => ({ ...c }));
      for (const c of deletable) await adapter.deleteCookie(c);
      setCheckedIds(new Set());
      await onRefresh();
      onNotify(`Deleted ${snapshots.length} cookies${skipNote} (auto-backed up).`, {
        label: dict.undo,
        run: async () => {
          for (const s of snapshots) await adapter.setCookie(toMutationInput(s));
          await onRefresh();
          onNotify(`Restored ${snapshots.length} cookies.`);
        },
      });
    } finally {
      setBusy(false);
    }
  };

  const handleBulkFlags = async (targets: CookieItem[], patch: Partial<CookieMutationInput>, label: string) => {
    setBusy(true);
    try {
      for (const c of targets) {
        await adapter.setCookie(toMutationInput(c, patch));
      }
      await onRefresh();
      onNotify(`Updated ${targets.length} cookie(s): ${label}.`);
    } catch (err) {
      onNotify(`Update failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleQuickImport = async () => {
    const raw = importText.trim();
    if (!raw) {
      onNotify('Paste cookies JSON, cookies.txt, Cookie header, or cURL first.');
      return;
    }
    setBusy(true);
    try {
      const parsed = parseImportText(raw, activeDom);
      if (importReplace) {
        await onAutoBackup?.(`Before Quick Import (${activeDom})`);
        await adapter.clearCookies(activeDom);
      }
      let ok = 0;
      let fail = 0;
      for (const c of parsed.cookies) {
        try {
          await adapter.setCookie(c);
          ok++;
        } catch {
          fail++;
        }
      }
      setImportOpen(false);
      setImportText('');
      await onRefresh();
      onNotify(`Imported ${ok} cookie(s)${fail > 0 ? `, ${fail} failed` : ''}.`);
    } catch (err) {
      onNotify(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  const handleClearExpired = async () => {
    const nowSec = Date.now() / 1000;
    const expired = cookies.filter(
      (c) => typeof c.expirationDate === 'number' && c.expirationDate > 0 && c.expirationDate < nowSec && !isCookieProtected(c),
    );
    if (expired.length === 0) {
      onNotify('No expired unprotected cookies found.');
      return;
    }
    setBusy(true);
    try {
      await onAutoBackup?.(`Before Clear Expired (${expired.length})`);
      const snapshots = expired.map((c) => ({ ...c }));
      for (const c of expired) await adapter.deleteCookie(c);
      await onRefresh();
      onNotify(`Removed ${snapshots.length} expired cookie(s).`, {
        label: dict.undo,
        run: async () => {
          for (const s of snapshots) await adapter.setCookie(toMutationInput(s));
          await onRefresh();
          onNotify(`Restored ${snapshots.length} cookie(s).`);
        },
      });
    } finally {
      setBusy(false);
    }
  };

  const handleClearUnprotected = async () => {
    if (!adapter.clearUnprotectedCookies) return;
    if (!confirm(`Clear all cookies EXCEPT ${protectedDomains.length} protected domain(s)?`)) return;
    setBusy(true);
    try {
      await onAutoBackup?.('Before Clear Unprotected');
      const removed = await adapter.clearUnprotectedCookies(protectedDomains);
      await onRefresh();
      onNotify(`Cleared ${removed} unprotected cookies (auto-backed up).`);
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
            title="Target domain"
            style={{ maxWidth: '210px' }}
          >
            <option value="*">All Domains ({domains.reduce((s, d) => s + d.count, 0)})</option>
            {domains.map((d) => (
              <option key={d.domain} value={d.domain}>
                {d.domain} ({d.count}{d.httpOnlyCount > 0 ? `, ${d.httpOnlyCount} HO` : ''})
              </option>
            ))}
          </select>
        )}

        <input
          class="copi-input copi-search"
          type="text"
          placeholder={dict.searchPlaceholder}
          value={searchQuery}
          onInput={(e) => onSearchChange((e.target as HTMLInputElement).value)}
        />

        <div class="copi-subtabs">
          {(['all', 'httpOnly', 'secure', 'jwt', 'expiring', 'frozen', 'audit'] as CookieFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              class={`copi-subtab ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f === 'all'
                ? 'All'
                : f === 'httpOnly'
                  ? 'HttpOnly'
                  : f === 'secure'
                    ? 'Secure'
                    : f === 'jwt'
                      ? 'JWT'
                      : f === 'expiring'
                        ? '<24h'
                        : f === 'frozen'
                          ? dict.frozen
                          : `Audit (${auditReport.issues.length})`}
            </button>
          ))}
        </div>

        <button
          type="button"
          class="copi-btn sm"
          disabled={filtered.length === 0}
          onClick={() => onCopy(exportEditThisCookieJson(filtered), `Copied all ${filtered.length} cookie(s) as JSON`)}
          title="Copy all visible cookies as JSON"
        >
          <CopyIcon /> Copy All
        </button>
        <button
          type="button"
          class="copi-btn sm"
          disabled={filtered.length === 0}
          onClick={() => {
            downloadTextFile(`copi-cookies-${activeDom || 'all'}.json`, exportEditThisCookieJson(filtered), 'application/json');
            onNotify(`Downloaded ${filtered.length} cookie(s).`);
          }}
          title="Download visible cookies as JSON"
        >
          .json
        </button>
        <button
          type="button"
          class={`copi-btn sm ${importOpen ? 'primary' : ''}`}
          onClick={() => setImportOpen((v) => !v)}
          title="Quick import cookies JSON, cookies.txt, header, or cURL"
        >
          Import
        </button>
        <button type="button" class="copi-btn primary sm" onClick={startNew}>
          <PlusIcon /> {dict.add}
        </button>
        <button
          type="button"
          class={`copi-btn sm ${isDomProtected ? 'primary' : ''}`}
          onClick={() => onToggleProtectDomain(activeDom)}
          title="Protect domain from accidental Clear"
        >
          <LockIcon locked={isDomProtected} /> {isDomProtected ? dict.protectedDomain : dict.protectDomain}
        </button>
        <button type="button" class="copi-btn sm" onClick={() => onRefresh()} title={dict.refresh} aria-label={dict.refresh}>
          <RefreshIcon />
        </button>
        <button
          type="button"
          class="copi-btn danger sm"
          disabled={filtered.length === 0 || busy}
          onClick={handleClearDomain}
        >
          <TrashIcon /> {dict.clear} ({filtered.length})
        </button>
        <button
          type="button"
          class="copi-btn sm"
          disabled={cookies.length === 0 || busy}
          onClick={handleClearExpired}
          title="Remove cookies whose expiration date is already in the past"
        >
          Clear Expired
        </button>
        {adapter.clearUnprotectedCookies && (
          <button type="button" class="copi-btn danger sm" disabled={busy} onClick={handleClearUnprotected}>
            {dict.clearUnprotected}
          </button>
        )}
      </div>

      {importOpen && (
        <div class="copi-card" style={{ margin: '10px 14px 0', flexShrink: 0 }}>
          <div class="copi-card-title">
            <span>Quick Import Cookies ({activeDom})</span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                ref={importFileRef}
                type="file"
                accept=".json,.txt,.curl,.sh"
                style={{ display: 'none' }}
                onChange={async (e) => {
                  const input = e.target as HTMLInputElement;
                  const file = input.files?.[0];
                  input.value = '';
                  if (!file) return;
                  setImportText(await file.text());
                }}
              />
              <button type="button" class="copi-btn sm" onClick={() => importFileRef.current?.click()}>Load File</button>
              <button type="button" class="copi-btn sm" onClick={() => setImportOpen(false)}>{dict.cancel}</button>
            </div>
          </div>
          <textarea
            class="copi-textarea"
            style={{ minHeight: '88px', marginBottom: '8px' }}
            placeholder="Paste EditThisCookie JSON, Netscape cookies.txt, Cookie: a=1; b=2, or cURL…"
            value={importText}
            onInput={(e) => setImportText((e.target as HTMLTextAreaElement).value)}
          />
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <label class="copi-check">
              <input type="checkbox" checked={importReplace} onChange={(e) => setImportReplace((e.target as HTMLInputElement).checked)} />
              {dict.replaceExisting}
            </label>
            <button type="button" class="copi-btn primary sm" disabled={busy} onClick={handleQuickImport}>{dict.importNow}</button>
          </div>
        </div>
      )}

      {checkedIds.size > 0 && (
        <div class="copi-bulk-bar">
          <span class="copi-badge amber">{checkedIds.size} {dict.selectedCount}</span>
          <button type="button" class="copi-btn sm" disabled={busy} onClick={() => handleExtendExpiry(checkedCookies, 30)}>
            {dict.extend30d}
          </button>
          <button type="button" class="copi-btn sm" disabled={busy} onClick={() => handleBulkFlags(checkedCookies, { secure: true }, 'Secure=true')}>
            +Secure
          </button>
          <button type="button" class="copi-btn sm" disabled={busy} onClick={() => handleBulkFlags(checkedCookies, { sameSite: 'lax' }, 'SameSite=Lax')}>
            Lax
          </button>
          <button type="button" class="copi-btn sm" disabled={busy} onClick={() => handleBulkFlags(checkedCookies, { sameSite: 'strict' }, 'SameSite=Strict')}>
            Strict
          </button>
          <button type="button" class="copi-btn sm" disabled={busy} onClick={() => handleBulkFlags(checkedCookies, { sameSite: 'no_restriction', secure: true }, 'SameSite=None+Secure')}>
            None
          </button>
          <button
            type="button"
            class="copi-btn sm"
            onClick={() => onCopy(exportCookieHeader(checkedCookies), 'Selected Cookie header copied')}
          >
            <CopyIcon /> Header
          </button>
          <button type="button" class="copi-btn danger sm" onClick={handleBulkDelete}>
            <TrashIcon /> {dict.deleteSelected}
          </button>
          <button type="button" class="copi-btn sm" style={{ marginLeft: 'auto' }} onClick={() => setCheckedIds(new Set())}>
            {dict.cancel}
          </button>
        </div>
      )}

      {!adapter.capabilities.canReadHttpOnly && (
        <div class="copi-notice">
          {adapter.capabilities.label}: {dict.nonHttpOnlyNotice}
        </div>
      )}

      {filter === 'audit' ? (
        <div style={{ flex: 1, overflowY: 'auto', padding: '14px', overscrollBehavior: 'contain' }}>
          <div class="copi-card">
            <div class="copi-card-title">
              <span>Cookie Health &amp; Security Audit</span>
              <span class={`copi-badge ${auditReport.score >= 80 ? 'green' : auditReport.score >= 55 ? 'amber' : 'red'}`}>
                Score {auditReport.score}/100
              </span>
            </div>
            <div class="copi-quota-row">
              <span>Cookie Header Size: <b>{headerBytes} B</b> / 4096 B limit</span>
              <span>HttpOnly: {auditReport.httpOnlyCount}/{auditReport.totalCookies} · Secure: {auditReport.secureCount}/{auditReport.totalCookies}</span>
            </div>
            <div class="copi-progress">
              <div
                class={`copi-progress-fill ${headerBytes > 4096 ? 'error' : headerBytes > 3500 ? 'warn' : ''}`}
                style={{ width: `${Math.min(100, (headerBytes / 4096) * 100)}%` }}
              />
            </div>
          </div>

          {auditReport.issues.length === 0 ? (
            <div class="copi-empty">{dict.auditClean}</div>
          ) : (
            auditReport.issues.map((issue) => (
              <div key={issue.id} class="copi-card">
                <div class="copi-card-title">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span class={`copi-badge ${issue.severity === 'critical' ? 'red' : issue.severity === 'warn' ? 'amber' : 'sky'}`}>
                      {issue.severity.toUpperCase()}
                    </span>
                    <span style={{ color: 'var(--md-on-surface)', fontWeight: 600 }}>{issue.title}</span>
                  </div>
                  {issue.cookieName && (
                    <button
                      type="button"
                      class="copi-btn sm"
                      onClick={() => {
                        const match = cookies.find((c) => c.name === issue.cookieName && (!issue.domain || c.domain === issue.domain));
                        if (match) {
                          setFilter('all');
                          setSelectedKey(cookieId(match));
                        }
                      }}
                    >
                      Inspect
                    </button>
                  )}
                </div>
                <div style={{ fontSize: '12px', color: 'var(--md-on-surface-variant)' }}>{issue.detail}</div>
              </div>
            ))
          )}
        </div>
      ) : (
        <div class="copi-split">
          <div class="copi-list-pane">
            {filtered.length === 0 ? (
              <div class="copi-empty">No cookies matched. Click <b>{dict.add}</b> to create one.</div>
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
                      <input
                        type="checkbox"
                        class="copi-row-check"
                        checked={checkedIds.has(id)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleChecked(id)}
                        aria-label={`Select ${c.name}`}
                      />
                      <span class="copi-row-name">{c.name}</span>
                      <span style={{ marginLeft: 'auto', fontSize: '11px', color: 'var(--md-on-surface-muted)' }}>
                        {c.domain}
                      </span>
                    </div>
                    <div class="copi-row-val">{c.value ? (maskSecrets ? maskSecretValue(c.value) : c.value) : '(empty)'}</div>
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
                      {frozen && <span class="copi-badge sky">{dict.frozen}</span>}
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
                  <span>{editing.name ? `${dict.edit}: ${editing.name}` : 'New Cookie'}</span>
                  <button type="button" class="copi-btn sm" onClick={() => setEditing(null)}>
                    {dict.cancel}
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span class="copi-label">Value</span>
                      <button
                        type="button"
                        class="copi-btn sm"
                        style={{ marginLeft: 'auto', minHeight: '22px', padding: '0 8px', fontSize: '11px' }}
                        onClick={() => {
                          try {
                            setEditing({ ...editing, value: JSON.stringify(JSON.parse(editing.value), null, 2) });
                          } catch {
                            onNotify('Value is not valid JSON.');
                          }
                        }}
                      >
                        Prettify JSON
                      </button>
                      <button
                        type="button"
                        class="copi-btn sm"
                        style={{ minHeight: '22px', padding: '0 8px', fontSize: '11px' }}
                        onClick={() => {
                          try {
                            setEditing({ ...editing, value: JSON.stringify(JSON.parse(editing.value)) });
                          } catch {
                            onNotify('Value is not valid JSON.');
                          }
                        }}
                      >
                        Minify
                      </button>
                    </div>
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
                    <span class="copi-label">Expires in (hours — empty for Session cookie)</span>
                    <input
                      class="copi-input"
                      type="number"
                      min="0"
                      value={expHours}
                      onInput={(e) => setExpHours((e.target as HTMLInputElement).value)}
                      placeholder="24"
                    />
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginTop: '4px' }}>
                      {(
                        [
                          ['Session', ''],
                          ['+1h', '1'],
                          ['+1d', '24'],
                          ['+7d', '168'],
                          ['+30d', '720'],
                          ['+1y', '8760'],
                        ] as const
                      ).map(([lbl, hrs]) => (
                        <button
                          key={lbl}
                          type="button"
                          class={`copi-btn sm ${expHours === hrs ? 'primary' : ''}`}
                          style={{ minHeight: '24px', padding: '0 9px', fontSize: '11px' }}
                          onClick={() => setExpHours(hrs)}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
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
                        HttpOnly {!adapter.capabilities.canReadHttpOnly && '(Extension/GM)'}
                      </label>
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                  <button type="button" class="copi-btn primary" disabled={busy} onClick={handleSave}>
                    {dict.save}
                  </button>
                </div>
              </div>
            ) : selectedCookie ? (
              <div>
                <div class="copi-card">
                  <div class="copi-card-title">
                    <span style={{ color: 'var(--md-primary)', textTransform: 'none', fontSize: '13.5px', fontFamily: 'var(--md-mono)' }}>
                      {selectedCookie.name}
                    </span>
                    <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        class={`copi-btn sm ${isCookieFrozen(selectedCookie) ? 'primary' : ''}`}
                        onClick={() => onToggleFreeze(selectedCookie)}
                      >
                        <LockIcon locked={isCookieFrozen(selectedCookie)} />
                        {isCookieFrozen(selectedCookie) ? dict.frozen : dict.freeze}
                      </button>
                      <button type="button" class="copi-btn sm" onClick={() => startEdit(selectedCookie)}>
                        {dict.edit}
                      </button>
                      <button type="button" class="copi-btn sm" onClick={() => startClone(selectedCookie)}>
                        {dict.clone}
                      </button>
                      <button type="button" class="copi-btn sm" disabled={busy} onClick={() => handleExtendExpiry([selectedCookie], 30)}>
                        {dict.extend30d}
                      </button>
                      <button
                        type="button"
                        class="copi-btn sm"
                        onClick={() => onCopy(exportEditThisCookieJson([selectedCookie]), 'Cookie JSON copied')}
                      >
                        <CopyIcon /> JSON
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
                        aria-label={dict.delete}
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

                <ValueInspector value={selectedCookie.value} maskSecrets={maskSecrets} onCopy={onCopy} />
              </div>
            ) : (
              <div class="copi-empty">Select a cookie to inspect, auto-decode, or freeze.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
