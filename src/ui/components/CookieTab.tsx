import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { auditCookies } from '../../core/audit';
import { isAuthCookieName } from '../../core/cookie-utils';
import { decodeShareString, inspectShareString } from '../../core/crypto';
import { decodeJwt, maskSecretValue } from '../../core/decoders';
import { exportEditThisCookieJson, exportSetCookieHeaders, parseImportText } from '../../core/formats';
import type { I18nDict } from '../../core/i18n';
import type { CookieItem, CookieMutationInput, DomainSummary, FreezeRule } from '../../types';
import { CopyIcon, LockIcon, StarIcon, TrashIcon } from '../icons';
import {
  type CookieDraft, CookieEditorForm, createCloneCookieDraft, createEditCookieDraft,
  createNewCookieDraft, EMPTY_DRAFT, resolveExpiryTimestamp, toMutationInput,
} from './CookieEditorForm';
import { type CookieFilter, type CookieSortBy, CookieToolbar } from './CookieToolbar';
import { DetailBar, type DetailPaneMode, initialDetailMode } from './DetailBar';
import { ValueInspector } from './ValueInspector';

export { type CookieDraft, EMPTY_DRAFT };
export type { CookieFilter, CookieSortBy };

interface CookieTabProps {
  adapter: CopiAdapter;
  dict: I18nDict;
  cookies: CookieItem[];
  domains: DomainSummary[];
  selectedDomain: string;
  currentDomain: string;
  freezeRules: FreezeRule[];
  protectedDomains: string[];
  pinnedCookies?: string[];
  maskSecrets?: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onDomainChange: (dom: string) => void;
  onRefresh: () => Promise<void>;
  onToggleFreeze: (cookie: CookieItem) => Promise<void>;
  onToggleProtectDomain: (domain: string) => Promise<void>;
  onTogglePinCookie?: (cookie: CookieItem) => void;
  onAutoBackup?: (reason: string) => Promise<void>;
  onNotify: (msg: string, undo?: { label: string; run: () => Promise<void> }) => void;
  onCopy: (text: string, label?: string) => void;
}

const errText = (err: unknown): string => (err instanceof Error ? err.message : String(err));

export function CookieTab({
  adapter, dict, cookies, domains, selectedDomain, currentDomain, freezeRules, protectedDomains,
  pinnedCookies = [], maskSecrets = false, searchQuery, onSearchChange, onDomainChange, onRefresh,
  onToggleFreeze, onToggleProtectDomain, onTogglePinCookie, onAutoBackup, onNotify, onCopy,
}: CookieTabProps): JSX.Element {
  const [filter, setFilter] = useState<CookieFilter>('all');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  const [editing, setEditing] = useState<CookieDraft | null>(null);
  const [editingOrig, setEditingOrig] = useState<CookieItem | null>(null);
  const [expHours, setExpHours] = useState<string>('24');
  const [busy, setBusy] = useState(false);
  const [sortBy, setSortBy] = useState<CookieSortBy>('name');
  const [detailMode, setDetailMode] = useState<DetailPaneMode>(() => initialDetailMode());

  const isCookieFrozen = (c: CookieItem) =>
    freezeRules.some((r) => r.enabled && r.target === 'cookie' && r.key === c.name);
  const cookieId = (c: CookieItem) => `${c.domain}|${c.path}|${c.name}|${c.storeId ?? ''}`;
  const cookiePinKey = (c: CookieItem) => `${c.domain.replace(/^\./, '').toLowerCase()}|${c.name}`;
  const isCookiePinned = (c: CookieItem) => pinnedCookies.includes(cookiePinKey(c));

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
  const { headerBytes } = auditReport;

  const filtered = useMemo(() => {
    if (filter === 'audit') return cookies;
    const q = searchQuery.trim().toLowerCase();
    const nowSec = Date.now() / 1000;
    const list = cookies.filter((c) => {
      if (filter === 'httpOnly' && !c.httpOnly) return false;
      if (filter === 'secure' && !c.secure) return false;
      if (filter === 'jwt' && !decodeJwt(c.value)) return false;
      if (filter === 'expiring' && (!c.expirationDate || c.expirationDate - nowSec > 86400)) return false;
      if (filter === 'frozen' && !isCookieFrozen(c)) return false;
      return !q || c.name.toLowerCase().includes(q) || c.value.toLowerCase().includes(q) || c.domain.toLowerCase().includes(q);
    });
    list.sort((a, b) => {
      const pinDiff = (isCookiePinned(a) ? 0 : 1) - (isCookiePinned(b) ? 0 : 1);
      if (pinDiff !== 0) return pinDiff;
      if (sortBy === 'size-desc') return b.value.length - a.value.length;
      if (sortBy === 'expiry-asc') {
        return (a.expirationDate ?? Number.MAX_SAFE_INTEGER) - (b.expirationDate ?? Number.MAX_SAFE_INTEGER);
      }
      return a.name.localeCompare(b.name);
    });
    return list;
  }, [cookies, searchQuery, filter, freezeRules, sortBy, pinnedCookies]);

  const selectedCookie = useMemo(() => {
    if (!filtered.length) return null;
    return (selectedKey && filtered.find((c) => cookieId(c) === selectedKey)) || filtered[0];
  }, [filtered, selectedKey]);

  const checkedCookies = useMemo(() => cookies.filter((c) => checkedIds.has(cookieId(c))), [cookies, checkedIds]);
  const authOrPinnedCookies = useMemo(() => filtered.filter((c) => isCookiePinned(c) || isAuthCookieName(c.name)), [filtered, pinnedCookies]);

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openEditor = (orig: CookieItem | null, next: { draft: CookieDraft; expHours: string }) => {
    setEditingOrig(orig);
    setEditing(next.draft);
    setExpHours(next.expHours);
    if (detailMode === 'min') setDetailMode('open');
  };

  const runBusy = async (task: () => Promise<void>, errPrefix?: string) => {
    setBusy(true);
    try {
      await task();
    } catch (err) {
      if (errPrefix) onNotify(`${errPrefix}: ${errText(err)}`);
      else throw err;
    } finally {
      setBusy(false);
    }
  };

  const deleteCookiesWithUndo = async (
    targets: CookieItem[], deletedMsg: string, restoredMsg: string, backupReason?: string, errPrefix?: string,
  ) => {
    if (!targets.length) return;
    await runBusy(async () => {
      if (backupReason) await onAutoBackup?.(backupReason);
      const snapshots = targets.map((c) => ({ ...c }));
      const removedIds = new Set(targets.map(cookieId));
      for (const c of targets) await adapter.deleteCookie(c);
      setCheckedIds((prev) => {
        const next = new Set(prev);
        for (const id of removedIds) next.delete(id);
        return next.size === prev.size ? prev : next;
      });
      await onRefresh();
      onNotify(deletedMsg, {
        label: dict.undo,
        run: async () => {
          for (const s of snapshots) await adapter.setCookie(toMutationInput(s));
          await onRefresh();
          onNotify(restoredMsg);
        },
      });
    }, errPrefix);
  };

  const handleExtendExpiry = (targets: CookieItem[], days: number) =>
    runBusy(async () => {
      const exp = Math.floor(Date.now() / 1000 + days * 86400);
      for (const c of targets) await adapter.setCookie(toMutationInput(c, { expirationDate: exp }));
      await onRefresh();
      onNotify(`Extended ${targets.length} cookie(s) by +${days} days.`);
    }, 'Extend failed');

  const handleSave = async () => {
    if (!editing || !editing.name.trim()) return onNotify('Cookie name is required.');
    await runBusy(async () => {
      const expirationDate = resolveExpiryTimestamp(expHours);
      const trimmedName = editing.name.trim();
      const nextDom = editing.domain ?? '';
      const nextPath = editing.path || '/';
      if (editingOrig && (editingOrig.name !== trimmedName || editingOrig.domain !== nextDom || (editingOrig.path || '/') !== nextPath)) {
        await adapter.deleteCookie(editingOrig);
      }
      await adapter.setCookie({ ...editing, name: trimmedName, path: nextPath, expirationDate });
      setEditingOrig(null);
      setEditing(null);
      await onRefresh();
      onNotify(`Saved "${trimmedName}".`);
    }, 'Save failed');
  };

  const handleDelete = (c: CookieItem) =>
    deleteCookiesWithUndo([c], `Deleted "${c.name}".`, `Restored "${c.name}".`, undefined, 'Delete failed');

  const handleBulkDelete = () =>
    deleteCookiesWithUndo(checkedCookies, `Deleted ${checkedCookies.length} selected cookies.`, `Restored ${checkedCookies.length} cookies.`);

  const handleClearDomain = async () => {
    if (selectedDomain !== '*' && isDomProtected) return onNotify(`Domain "${activeDom}" is protected. Unprotect it first.`);
    const deletable = filtered.filter((c) => !isCookieProtected(c));
    const skipped = filtered.length - deletable.length;
    if (deletable.length === 0) return onNotify(`All ${filtered.length} visible cookies belong to protected domains.`);
    const label = selectedDomain === '*' ? 'ALL unprotected domains' : activeDom;
    const skipNote = skipped > 0 ? ` (${skipped} protected skipped)` : '';
    if (!confirm(`Delete ${deletable.length} cookies on ${label}${skipNote}?`)) return;
    await deleteCookiesWithUndo(
      deletable, `Deleted ${deletable.length} cookies${skipNote} (auto-backed up).`,
      `Restored ${deletable.length} cookies.`, `Before Clear (${label})`,
    );
  };

  const handleBulkFlags = (targets: CookieItem[], patch: Partial<CookieMutationInput>, label: string) =>
    runBusy(async () => {
      for (const c of targets) await adapter.setCookie(toMutationInput(c, patch));
      await onRefresh();
      onNotify(`Updated ${targets.length} cookie(s): ${label}.`);
    }, 'Update failed');

  const handleQuickImport = async (rawText: string, importReplace: boolean): Promise<boolean> => {
    const raw = rawText.trim();
    if (!raw) {
      onNotify('Paste cookies JSON, cookies.txt, Set-Cookie, Cookie header, cURL, or copi1: share string first.');
      return false;
    }
    setBusy(true);
    try {
      const parsed = parseImportText(inspectShareString(raw) ? await decodeShareString(raw) : raw, activeDom);
      if (importReplace) {
        await onAutoBackup?.(`Before Quick Import (${activeDom})`);
        await adapter.clearCookies(activeDom);
      }
      let ok = 0;
      let fail = 0;
      for (const c of parsed.cookies) {
        try { await adapter.setCookie(c); ok++; } catch { fail++; }
      }
      await onRefresh();
      onNotify(`Imported ${ok} cookie(s)${fail > 0 ? `, ${fail} failed` : ''}.`);
      return true;
    } catch (err) {
      onNotify(`Import failed: ${errText(err)}`);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleClearExpired = async () => {
    const nowSec = Date.now() / 1000;
    const expired = cookies.filter(
      (c) => typeof c.expirationDate === 'number' && c.expirationDate > 0 && c.expirationDate < nowSec && !isCookieProtected(c),
    );
    if (expired.length === 0) return onNotify('No expired unprotected cookies found.');
    await deleteCookiesWithUndo(
      expired, `Removed ${expired.length} expired cookie(s).`,
      `Restored ${expired.length} cookie(s).`, `Before Clear Expired (${expired.length})`,
    );
  };

  const handleClearUnprotected = async () => {
    if (!adapter.clearUnprotectedCookies) return;
    if (!confirm(`Clear all cookies EXCEPT ${protectedDomains.length} protected domain(s)?`)) return;
    await runBusy(async () => {
      await onAutoBackup?.('Before Clear Unprotected');
      const removed = await adapter.clearUnprotectedCookies!(protectedDomains);
      await onRefresh();
      onNotify(`Cleared ${removed} unprotected cookies (auto-backed up).`);
    });
  };

  const inspectAuditCookie = (cookieName: string, domain?: string) => {
    const match = cookies.find((c) => c.name === cookieName && (!domain || c.domain === domain));
    if (match) {
      setFilter('all');
      setSelectedKey(cookieId(match));
      if (detailMode === 'min') setDetailMode('open');
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <CookieToolbar
        dict={dict} capabilities={adapter.capabilities} canClearUnprotected={Boolean(adapter.clearUnprotectedCookies)}
        domains={domains} selectedDomain={selectedDomain} activeDom={activeDom} searchQuery={searchQuery}
        sortBy={sortBy} filter={filter} auditIssueCount={auditReport.issues.length}
        totalCount={cookies.length} filtered={filtered} authOrPinnedCookies={authOrPinnedCookies} checkedCookies={checkedCookies}
        isDomProtected={isDomProtected} busy={busy}
        onDomainChange={onDomainChange} onSearchChange={onSearchChange} onSortChange={setSortBy} onFilterChange={setFilter}
        onRefresh={() => onRefresh()} onStartNew={() => openEditor(null, createNewCookieDraft(activeDom))}
        onToggleProtectDomain={() => onToggleProtectDomain(activeDom)}
        onClearDomain={handleClearDomain} onClearExpired={handleClearExpired}
        onExtendVisible30d={() => handleExtendExpiry(filtered, 30)}
        onClearUnprotected={handleClearUnprotected}
        onQuickImport={handleQuickImport}
        onBulkExtend30d={() => handleExtendExpiry(checkedCookies, 30)}
        onBulkFlags={(patch, label) => handleBulkFlags(checkedCookies, patch, label)}
        onBulkDelete={handleBulkDelete} onClearSelection={() => setCheckedIds(new Set())}
        onCopy={onCopy} onNotify={onNotify}
      />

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
                    <button type="button" class="copi-btn sm" onClick={() => inspectAuditCookie(issue.cookieName!, issue.domain)}>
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
        <div class={`copi-split detail-${detailMode}`}>
          <div class="copi-list-pane">
            {filtered.length === 0 ? (
              <div class="copi-empty">No cookies matched. Click <b>{dict.add}</b> to create one.</div>
            ) : (
              filtered.map((c) => {
                const id = cookieId(c);
                const frozen = isCookieFrozen(c);
                const pinned = isCookiePinned(c);
                const jwt = decodeJwt(c.value);
                const isSelected = !editing && selectedCookie && cookieId(selectedCookie) === id;
                return (
                  <div
                    key={id} class={`copi-row ${isSelected ? 'selected' : ''}`}
                    onClick={() => { setEditing(null); setSelectedKey(id); if (detailMode === 'min') setDetailMode('open'); }}
                  >
                    <div class="copi-row-top">
                      <input
                        type="checkbox" class="copi-row-check" checked={checkedIds.has(id)}
                        onClick={(e) => e.stopPropagation()} onChange={() => toggleChecked(id)} aria-label={`Select ${c.name}`}
                      />
                      <span class="copi-row-name">{c.name}</span>
                      <span style={{ marginLeft: 'auto', fontSize: '11px', color: 'var(--md-on-surface-muted)' }}>{c.domain}</span>
                      {onTogglePinCookie && (
                        <button
                          type="button" class={`copi-row-pin ${pinned ? 'pinned' : ''}`}
                          title={pinned ? `Unpin "${c.name}"` : `Pin "${c.name}" to top`} aria-label={`Pin ${c.name}`}
                          onClick={(e) => { e.stopPropagation(); onTogglePinCookie(c); }}
                        >
                          <StarIcon size={13} filled={pinned} />
                        </button>
                      )}
                      <button
                        type="button" class="copi-row-copy" title={`Copy "${c.name}" value`} aria-label={`Copy ${c.name}`}
                        onClick={(e) => { e.stopPropagation(); onCopy(c.value, `Copied "${c.name}"`); }}
                      >
                        <CopyIcon size={13} />
                      </button>
                    </div>
                    <div class="copi-row-val">{c.value ? (maskSecrets ? maskSecretValue(c.value) : c.value) : '(empty)'}</div>
                    <div class="copi-row-badges">
                      {c.httpOnly && <span class="copi-badge amber">HttpOnly</span>}
                      {c.secure && <span class="copi-badge sky">Secure</span>}
                      {c.sameSite && c.sameSite !== 'unspecified' && <span class="copi-badge muted">SameSite:{c.sameSite}</span>}
                      {c.partitionKey && <span class="copi-badge violet">CHIPS</span>}
                      {c.storeId && c.storeId !== '0' && <span class="copi-badge muted">Store:{c.storeId}</span>}
                      {c.session && <span class="copi-badge muted">Session</span>}
                      {jwt && <span class={`copi-badge ${jwt.isExpired ? 'red' : 'violet'}`}>JWT {jwt.isExpired ? 'Expired' : 'Valid'}</span>}
                      {frozen && <span class="copi-badge sky">{dict.frozen}</span>}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div class="copi-detail-pane">
            <DetailBar
              label={editing ? (editing.name ? `Edit: ${editing.name}` : 'New Cookie') : selectedCookie ? selectedCookie.name : 'Detail'}
              mode={detailMode} onModeChange={setDetailMode}
              onQuickCopy={selectedCookie ? () => onCopy(selectedCookie.value, `Copied "${selectedCookie.name}"`) : undefined}
              quickCopyTitle={selectedCookie ? `Copy "${selectedCookie.name}" value` : 'Copy'}
            />
            <div class="copi-detail-content">
              {editing ? (
                <CookieEditorForm
                  dict={dict} draft={editing} expHours={expHours} busy={busy}
                  canReadHttpOnly={adapter.capabilities.canReadHttpOnly}
                  onDraftChange={setEditing} onExpHoursChange={setExpHours}
                  onSave={handleSave} onCancel={() => { setEditingOrig(null); setEditing(null); }} onNotify={onNotify}
                />
              ) : selectedCookie ? (
                <div>
                  <div class="copi-card">
                    <div class="copi-card-title">
                      <span style={{ color: 'var(--md-primary)', textTransform: 'none', fontSize: '13.5px', fontFamily: 'var(--md-mono)' }}>
                        {selectedCookie.name}
                      </span>
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                        <button
                          type="button" class={`copi-btn sm ${isCookieFrozen(selectedCookie) ? 'primary' : ''}`}
                          onClick={() => onToggleFreeze(selectedCookie)}
                        >
                          <LockIcon locked={isCookieFrozen(selectedCookie)} />
                          {isCookieFrozen(selectedCookie) ? dict.frozen : dict.freeze}
                        </button>
                        <button type="button" class="copi-btn sm" onClick={() => openEditor(selectedCookie, createEditCookieDraft(selectedCookie))}>{dict.edit}</button>
                        <button type="button" class="copi-btn sm" onClick={() => openEditor(null, createCloneCookieDraft(selectedCookie))}>{dict.clone}</button>
                        <button type="button" class="copi-btn sm" disabled={busy} onClick={() => handleExtendExpiry([selectedCookie], 30)}>{dict.extend30d}</button>
                        <button type="button" class="copi-btn sm" onClick={() => onCopy(exportEditThisCookieJson([selectedCookie]), 'Cookie JSON copied')}><CopyIcon /> JSON</button>
                        <button type="button" class="copi-btn sm" onClick={() => onCopy(exportSetCookieHeaders([selectedCookie]), 'Set-Cookie header copied')}><CopyIcon /> Set-Cookie</button>
                        <button type="button" class="copi-btn sm" onClick={() => onCopy(`${selectedCookie.name}=${selectedCookie.value}`, 'Cookie pair copied')}><CopyIcon /> Pair</button>
                        <button type="button" class="copi-btn danger sm" disabled={busy} aria-label={dict.delete} onClick={() => handleDelete(selectedCookie)}><TrashIcon /></button>
                      </div>
                    </div>

                    <div class="copi-kv-grid">
                      <span class="copi-kv-key">Domain</span><span class="copi-kv-val">{selectedCookie.domain}</span>
                      <span class="copi-kv-key">Path</span><span class="copi-kv-val">{selectedCookie.path}</span>
                      <span class="copi-kv-key">Flags</span>
                      <span class="copi-kv-val">
                        {[
                          selectedCookie.httpOnly && 'HttpOnly',
                          selectedCookie.secure && 'Secure',
                          selectedCookie.sameSite && `SameSite=${selectedCookie.sameSite}`,
                          selectedCookie.hostOnly && 'HostOnly',
                        ].filter(Boolean).join(' · ') || 'None'}
                      </span>
                      <span class="copi-kv-key">Expires</span>
                      <span class="copi-kv-val">
                        {selectedCookie.expirationDate ? new Date(selectedCookie.expirationDate * 1000).toLocaleString() : 'Session'}
                      </span>
                      {selectedCookie.storeId && (
                        <>
                          <span class="copi-kv-key">Store ID</span>
                          <span class="copi-kv-val">{selectedCookie.storeId}</span>
                        </>
                      )}
                      {selectedCookie.partitionKey && (
                        <>
                          <span class="copi-kv-key">Partition</span>
                          <span class="copi-kv-val">{selectedCookie.partitionKey}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <ValueInspector value={selectedCookie.value} maskSecrets={maskSecrets} onCopy={onCopy} />
                </div>
              ) : (
                <div class="copi-empty">Select a cookie to inspect, auto-decode, or freeze.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
