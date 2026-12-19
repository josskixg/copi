import type { JSX } from 'preact';
import { useRef, useState } from 'preact/hooks';
import {
  COOKIE_COPY_MODES,
  type CookieCopyMode,
  formatCookiesForCopy,
  getCookieCopyMeta,
} from '../../core/copy-modes';
import { encodeShareString } from '../../core/crypto';
import { exportCookieHeader, exportEditThisCookieJson, exportSetCookieHeaders } from '../../core/formats';
import type { I18nDict } from '../../core/i18n';
import { downloadTextFile } from '../../core/page-utils';
import { sharedWatcher } from '../../core/watcher';
import type { AdapterCapabilities, CookieItem, CookieMutationInput, DomainSummary } from '../../types';
import { CopyIcon, LinkIcon, LockIcon, PlusIcon, RefreshIcon, TrashIcon } from '../icons';
import { M3ActionMenu, type M3ActionMenuItem, M3Select, M3SplitCopy } from './M3Menu';
import { NoticeBanner } from './NoticeBanner';

const COOKIE_BAR_MIN_KEY = '__copi_cookie_bar_min_v1__';
const COOKIE_COPY_FMT_KEY = '__copi_cookie_copy_fmt_v1__';

function readCookieBarMin(): boolean {
  try {
    return window.localStorage.getItem(COOKIE_BAR_MIN_KEY) === '1';
  } catch {
    return false;
  }
}

function readCookieCopyMode(): CookieCopyMode {
  try {
    const val = window.localStorage.getItem(COOKIE_COPY_FMT_KEY);
    if (COOKIE_COPY_MODES.some((m) => m.id === val)) return val as CookieCopyMode;
  } catch {
    // ignore restricted storage
  }
  return 'json';
}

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
  authOrPinnedCookies: CookieItem[];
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
  onExtendVisible30d: () => void;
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
  searchQuery, sortBy, filter, auditIssueCount, totalCount, filtered, authOrPinnedCookies, checkedCookies,
  isDomProtected, busy, onDomainChange, onSearchChange, onSortChange, onFilterChange,
  onRefresh, onStartNew, onToggleProtectDomain, onClearDomain, onClearExpired, onExtendVisible30d, onClearUnprotected,
  onQuickImport, onBulkExtend30d, onBulkFlags, onBulkDelete, onClearSelection, onCopy, onNotify,
}: CookieToolbarProps): JSX.Element {
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importReplace, setImportReplace] = useState(false);
  const [barMin, setBarMin] = useState<boolean>(() => readCookieBarMin());
  const [copyMode, setCopyMode] = useState<CookieCopyMode>(() => readCookieCopyMode());
  const importFileRef = useRef<HTMLInputElement | null>(null);

  const changeCopyMode = (next: CookieCopyMode) => {
    setCopyMode(next);
    sharedWatcher.withInternalMutation(() => {
      try {
        window.localStorage.setItem(COOKIE_COPY_FMT_KEY, next);
      } catch {
        // ignore restricted storage
      }
    });
  };
  const activeCopyMeta = getCookieCopyMeta(copyMode);
  const activeOriginUrl = activeDom ? `https://${activeDom.replace(/^\./, '')}/` : 'https://example.com/';

  const toggleBarMin = () => {
    setBarMin((prev) => {
      const next = !prev;
      sharedWatcher.withInternalMutation(() => {
        try {
          if (next) window.localStorage.setItem(COOKIE_BAR_MIN_KEY, '1');
          else window.localStorage.removeItem(COOKIE_BAR_MIN_KEY);
        } catch {
          // ignore restricted storage
        }
      });
      return next;
    });
  };

  const filteredCount = filtered.length;
  const checkedCount = checkedCookies.length;
  const domainOptions = [
    { value: '*', label: `All Domains (${domains.reduce((s, d) => s + d.count, 0)})` },
    ...domains.map((d) => ({
      value: d.domain,
      label: d.domain,
      hint: d.httpOnlyCount > 0 ? `${d.count} / ${d.httpOnlyCount} HO` : String(d.count),
    })),
  ];
  const sortOptions: ReadonlyArray<{ value: CookieSortBy; label: string }> = [
    { value: 'name', label: 'A-Z' },
    { value: 'size-desc', label: 'Size: High' },
    { value: 'expiry-asc', label: 'Expiry: Soon' },
  ];
  const copyFormatOptions = COOKIE_COPY_MODES.map((m) => ({ value: m.id, label: m.label, hint: `.${m.ext}` }));
  const exportMenuItems: M3ActionMenuItem[] = [
    {
      id: 'download',
      label: `Download ${activeCopyMeta.label}`,
      hint: `.${activeCopyMeta.ext}`,
      disabled: filteredCount === 0,
      onSelect: () => {
        downloadTextFile(
          `copi-cookies-${activeDom || 'all'}.${activeCopyMeta.ext}`,
          formatCookiesForCopy(copyMode, filtered, activeOriginUrl),
          activeCopyMeta.mime,
        );
        onNotify(`Downloaded ${filteredCount} cookie(s) (.${activeCopyMeta.ext}).`);
      },
    },
    {
      id: 'share',
      label: 'Copy Share string',
      hint: 'copi1:',
      disabled: filteredCount === 0,
      onSelect: async () => {
        const token = await encodeShareString(exportEditThisCookieJson(filtered));
        onCopy(token, `Copied compact share string (${filteredCount} cookies)`);
      },
    },
    {
      id: 'import',
      label: importOpen ? 'Hide Import panel' : 'Import cookies',
      onSelect: () => setImportOpen((v) => !v),
    },
  ];
  const clearMenuItems: M3ActionMenuItem[] = [
    { id: 'visible', label: `Clear visible`, hint: `${filteredCount}`, danger: true, disabled: filteredCount === 0 || busy, onSelect: onClearDomain },
    { id: 'expired', label: 'Clear expired', disabled: totalCount === 0 || busy, onSelect: onClearExpired },
  ];
  if (canClearUnprotected) {
    clearMenuItems.push({ id: 'unprotected', label: dict.clearUnprotected, danger: true, disabled: busy, onSelect: onClearUnprotected });
  }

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
            <M3Select
              value={selectedDomain}
              options={domainOptions}
              onChange={onDomainChange}
              ariaLabel="Target domain"
              title="Target domain"
              pill
              sm
              style={{ maxWidth: '190px' }}
            />
          )}

          <input
            class="copi-input copi-search"
            type="text"
            placeholder={dict.searchPlaceholder}
            value={searchQuery}
            onInput={(e) => onSearchChange((e.target as HTMLInputElement).value)}
            style={{ height: '30px', padding: '4px 12px' }}
          />

          <M3Select
            value={sortBy}
            options={sortOptions}
            onChange={onSortChange}
            ariaLabel="Sort cookies"
            title="Sort cookies"
            pill
            sm
            alignEnd
            minMenuWidth={148}
          />

          <button type="button" class="copi-btn sm" onClick={onRefresh} title={dict.refresh} aria-label={dict.refresh}>
            <RefreshIcon />
          </button>
          <button
            type="button"
            class={`copi-btn sm ${barMin ? '' : 'active'}`}
            onClick={toggleBarMin}
            title={barMin ? 'Show filter chips & actions' : 'Collapse filter chips & actions'}
            aria-label={barMin ? 'Expand toolbar' : 'Collapse toolbar'}
            aria-expanded={!barMin}
          >
            {barMin ? 'Tools' : 'Compact'}
          </button>
        </div>

        {!barMin && (
        <>
        <div class="copi-subtabs">
          {FILTER_ORDER.map((f) => (
            <button key={f} type="button" class={`copi-subtab ${filter === f ? 'active' : ''}`} onClick={() => onFilterChange(f)}>
              {filterTabLabel(f, dict, auditIssueCount)}
            </button>
          ))}
        </div>

        <div class="copi-toolbar-btns">
          <M3SplitCopy
            value={copyMode}
            options={copyFormatOptions}
            disabled={filteredCount === 0}
            copyTitle={`Copy all visible cookies as ${activeCopyMeta.label}`}
            formatAriaLabel="Cookie Copy All format"
            onCopy={() => onCopy(formatCookiesForCopy(copyMode, filtered, activeOriginUrl), `Copied all ${filteredCount} cookie(s) as ${activeCopyMeta.label}`)}
            onChange={changeCopyMode}
          />
          <button
            type="button" class="copi-btn sm" disabled={authOrPinnedCookies.length === 0}
            title={`Copy only pinned or auth/session cookies as ${activeCopyMeta.label}`}
            onClick={() => onCopy(formatCookiesForCopy(copyMode, authOrPinnedCookies, activeOriginUrl), `Copied ${authOrPinnedCookies.length} pinned/auth cookie(s) as ${activeCopyMeta.label}`)}
          >
            <CopyIcon size={13} /> Auth ({authOrPinnedCookies.length})
          </button>
          <M3ActionMenu label="Export" items={exportMenuItems} ariaLabel="Cookie export and import menu" />
          <button type="button" class="copi-btn primary sm" onClick={onStartNew}>
            <PlusIcon size={13} /> {dict.add}
          </button>
          <button
            type="button"
            class={`copi-btn sm ${isDomProtected ? 'primary' : ''}`}
            onClick={onToggleProtectDomain}
            title="Protect domain from accidental Clear"
          >
            <LockIcon size={13} locked={isDomProtected} /> {isDomProtected ? dict.protectedDomain : dict.protectDomain}
          </button>
          {filter === 'expiring' && (
            <button
              type="button"
              class="copi-btn primary sm"
              disabled={filteredCount === 0 || busy}
              onClick={onExtendVisible30d}
              title="Extend all visible expiring (<24h) cookies by +30 days"
            >
              Extend All +30d ({filteredCount})
            </button>
          )}
          <M3ActionMenu
            label={dict.clear}
            icon={<TrashIcon size={13} />}
            items={clearMenuItems}
            ariaLabel="Clear cookies menu"
            danger
            disabled={totalCount === 0 || busy}
          />
        </div>
        </>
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
            onClick={() => onCopy(formatCookiesForCopy('plain', checkedCookies, activeOriginUrl), `Copied ${checkedCount} selected cookie(s) plain`)}
          >
            <CopyIcon /> Plain
          </button>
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
        <NoticeBanner id="cookie-non-httponly" onDismiss={() => onNotify('Notice hidden. Restore anytime in Tools.')}>
          {capabilities.label}: {dict.nonHttpOnlyNotice} (Instagram <code>sessionid</code>, <code>mid</code>, <code>datr</code> = <b>HttpOnly</b>; butuh Extension MV3 / Tampermonkey 5+ <code>GM_cookie</code>).
        </NoticeBanner>
      )}
    </>
  );
}
