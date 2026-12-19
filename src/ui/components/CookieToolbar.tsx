import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { encodeShareString } from '../../core/crypto';
import { exportCookieHeader, exportEditThisCookieJson, exportSetCookieHeaders } from '../../core/formats';
import type { I18nDict } from '../../core/i18n';
import { downloadTextFile } from '../../core/page-utils';
import type { AdapterCapabilities, CookieItem, CookieMutationInput, DomainSummary } from '../../types';
import { CopyIcon, LinkIcon, LockIcon, PlusIcon, RefreshIcon, TrashIcon } from '../icons';

export type CookieFilter = 'all' | 'httpOnly' | 'secure' | 'jwt' | 'expiring' | 'frozen' | 'audit';
export type CookieSortBy = 'name' | 'size-desc' | 'expiry-asc';

const FILTER_ORDER: readonly CookieFilter[] = ['all', 'httpOnly', 'secure', 'jwt', 'expiring', 'frozen', 'audit'];

function filterTabLabel(f: CookieFilter, dict: I18nDict, auditIssueCount: number): string {
  if (f === 'all') return 'All';
  if (f === 'httpOnly') return 'HttpOnly';
  if (f === 'secure') return 'Secure';
  if (f === 'jwt') return 'JWT';
  if (f === 'expiring') return '<24h';
  if (f === 'frozen') return dict.frozen;
  return `Audit (${auditIssueCount})`;
}

export interface CookieToolbarProps {
  dict: I18nDict;
  capabilities: AdapterCapabilities;
  canClearUnprotected: boolean;
  domains: DomainSummary[];
  selectedDomain: string;
  activeDom: string;
  searchQuery: string;
  sortBy: CookieSortBy;
  filter: CookieFilter;
  auditIssueCount: number;
  totalCount: number;
  filtered: CookieItem[];
  checkedCookies: CookieItem[];
  isDomProtected: boolean;
  busy: boolean;
  onDomainChange: (dom: string) => void;
  onSearchChange: (q: string) => void;
  onSortChange: (sort: CookieSortBy) => void;
  onFilterChange: (filter: CookieFilter) => void;
  onRefresh: () => void;
  onStartNew: () => void;
  onToggleProtectDomain: () => void;
  onClearDomain: () => void;
  onClearExpired: () => void;
  onClearUnprotected: () => void;
  onQuickImport: (rawText: string, replaceExisting: boolean) => Promise<boolean>;
  onBulkExtend30d: () => void;
  onBulkFlags: (patch: Partial<CookieMutationInput>, label: string) => void;
  onBulkDelete: () => void;
  onClearSelection: () => void;
  onCopy: (text: string, label?: string) => void;
  onNotify: (msg: string) => void;
}

export function CookieToolbar({
  dict, capabilities, canClearUnprotected, domains, selectedDomain, activeDom,
  searchQuery, sortBy, filter, auditIssueCount, totalCount, filtered, checkedCookies,
  isDomProtected, busy, onDomainChange, onSearchChange, onSortChange, onFilterChange,
  onRefresh, onStartNew, onToggleProtectDomain, onClearDomain, onClearExpired, onClearUnprotected,
  onQuickImport, onBulkExtend30d, onBulkFlags, onBulkDelete, onClearSelection, onCopy, onNotify,
}: CookieToolbarProps): JSX.Element {
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importReplace, setImportReplace] = useState(false);
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const filteredCount = filtered.length;
  const checkedCount = checkedCookies.length;

  const submitQuickImport = async () => {
    if (await onQuickImport(importText, importReplace)) {
      setImportOpen(false);
      setImportText('');
    }
  };

  return (
    <>
      <div class="copi-toolbar">
        <div class="copi-toolbar-row">
          {capabilities.canCrossOriginCookies && (
            <select
              class="copi-select"
              value={selectedDomain}
              onChange={(e) => onDomainChange((e.target as HTMLSelectElement).value)}
              title="Target domain"
              style={{ maxWidth: '190px', height: '30px', padding: '3px 8px' }}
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
            style={{ height: '30px', padding: '4px 12px' }}
          />

          <select
            class="copi-select"
            value={sortBy}
            onChange={(e) => onSortChange((e.target as HTMLSelectElement).value as CookieSortBy)}
            title="Sort cookies"
            style={{ height: '30px', padding: '3px 8px' }}
          >
            <option value="name">A-Z</option>
            <option value="size-desc">Size: High</option>
            <option value="expiry-asc">Expiry: Soon</option>
          </select>

          <button type="button" class="copi-btn sm" onClick={onRefresh} title={dict.refresh} aria-label={dict.refresh}>
            <RefreshIcon />
          </button>
        </div>

        <div class="copi-subtabs">
          {FILTER_ORDER.map((f) => (
            <button key={f} type="button" class={`copi-subtab ${filter === f ? 'active' : ''}`} onClick={() => onFilterChange(f)}>
              {filterTabLabel(f, dict, auditIssueCount)}
            </button>
          ))}
        </div>

        <div class="copi-toolbar-btns">
          <button
            type="button" class="copi-btn sm" disabled={filteredCount === 0} title="Copy all visible cookies as JSON"
            onClick={() => onCopy(exportEditThisCookieJson(filtered), `Copied all ${filteredCount} cookie(s) as JSON`)}
          >
            <CopyIcon /> Copy All
          </button>
          <button
            type="button" class="copi-btn sm" disabled={filteredCount === 0} title="Copy compressed single-line copi1: share string"
            onClick={async () => {
              const token = await encodeShareString(exportEditThisCookieJson(filtered));
              onCopy(token, `Copied compact share string (${filteredCount} cookies)`);
            }}
          >
            <LinkIcon /> Share
          </button>
          <button
            type="button" class="copi-btn sm" disabled={filteredCount === 0} title="Download visible cookies as JSON"
            onClick={() => {
              downloadTextFile(`copi-cookies-${activeDom || 'all'}.json`, exportEditThisCookieJson(filtered), 'application/json');
              onNotify(`Downloaded ${filteredCount} cookie(s).`);
            }}
          >
            .json
          </button>
          <button
            type="button"
            class={`copi-btn sm ${importOpen ? 'primary' : ''}`}
            onClick={() => setImportOpen((v) => !v)}
            title="Quick import JSON, cookies.txt, Set-Cookie, header, cURL, or copi1: share string"
          >
            Import
          </button>
          <button type="button" class="copi-btn primary sm" onClick={onStartNew}>
            <PlusIcon /> {dict.add}
          </button>
          <button
            type="button"
            class={`copi-btn sm ${isDomProtected ? 'primary' : ''}`}
            onClick={onToggleProtectDomain}
            title="Protect domain from accidental Clear"
          >
            <LockIcon locked={isDomProtected} /> {isDomProtected ? dict.protectedDomain : dict.protectDomain}
          </button>
          <button type="button" class="copi-btn danger sm" disabled={filteredCount === 0 || busy} onClick={onClearDomain}>
            <TrashIcon /> {dict.clear} ({filteredCount})
          </button>
          <button
            type="button"
            class="copi-btn sm"
            disabled={totalCount === 0 || busy}
            onClick={onClearExpired}
            title="Remove cookies whose expiration date is already in the past"
          >
            Clear Expired
          </button>
          {canClearUnprotected && (
            <button type="button" class="copi-btn danger sm" disabled={busy} onClick={onClearUnprotected}>
              {dict.clearUnprotected}
            </button>
          )}
        </div>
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
                  if (file) setImportText(await file.text());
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
            <button type="button" class="copi-btn primary sm" disabled={busy} onClick={submitQuickImport}>{dict.importNow}</button>
          </div>
        </div>
      )}

      {checkedCount > 0 && (
        <div class="copi-bulk-bar">
          <span class="copi-badge amber">{checkedCount} {dict.selectedCount}</span>
          <button type="button" class="copi-btn sm" disabled={busy} onClick={onBulkExtend30d}>{dict.extend30d}</button>
          <button type="button" class="copi-btn sm" disabled={busy} onClick={() => onBulkFlags({ secure: true }, 'Secure=true')}>+Secure</button>
          <button type="button" class="copi-btn sm" disabled={busy} onClick={() => onBulkFlags({ sameSite: 'lax' }, 'SameSite=Lax')}>Lax</button>
          <button type="button" class="copi-btn sm" disabled={busy} onClick={() => onBulkFlags({ sameSite: 'strict' }, 'SameSite=Strict')}>Strict</button>
          <button type="button" class="copi-btn sm" disabled={busy} onClick={() => onBulkFlags({ sameSite: 'no_restriction', secure: true }, 'SameSite=None+Secure')}>None</button>
          <button
            type="button" class="copi-btn sm"
            onClick={() => onCopy(exportEditThisCookieJson(checkedCookies), `Copied ${checkedCount} selected cookie(s) JSON`)}
          >
            <CopyIcon /> JSON
          </button>
          <button
            type="button" class="copi-btn sm"
            onClick={() => onCopy(exportSetCookieHeaders(checkedCookies), 'Selected Set-Cookie headers copied')}
          >
            <CopyIcon /> Set-Cookie
          </button>
          <button
            type="button" class="copi-btn sm"
            onClick={async () => {
              const token = await encodeShareString(exportEditThisCookieJson(checkedCookies));
              onCopy(token, `Copied copi1: share string (${checkedCount} cookies)`);
            }}
          >
            <LinkIcon /> Share
          </button>
          <button
            type="button" class="copi-btn sm"
            onClick={() => onCopy(exportCookieHeader(checkedCookies), 'Selected Cookie header copied')}
          >
            <CopyIcon /> Header
          </button>
          <button type="button" class="copi-btn danger sm" onClick={onBulkDelete}><TrashIcon /> {dict.deleteSelected}</button>
          <button type="button" class="copi-btn sm" style={{ marginLeft: 'auto' }} onClick={onClearSelection}>{dict.cancel}</button>
        </div>
      )}

      {!capabilities.canReadHttpOnly && (
        <div class="copi-notice">
          {capabilities.label}: {dict.nonHttpOnlyNotice} (misalnya <code>sessionid</code>, <code>mid</code>, atau <code>datr</code> pada Instagram berflag <b>HttpOnly</b> sehingga hanya bisa dibaca lewat Extension MV3 atau Tampermonkey 5+ <code>GM_cookie</code>).
        </div>
      )}
    </>
  );
}
