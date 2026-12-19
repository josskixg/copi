import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import {
  STORAGE_COPY_MODES,
  type StorageCopyMode,
  formatStorageForCopy,
  getStorageCopyMeta,
} from '../../core/copy-modes';
import { encodeShareString } from '../../core/crypto';
import type { I18nDict } from '../../core/i18n';
import { downloadTextFile, formatBytes } from '../../core/page-utils';
import { sharedWatcher } from '../../core/watcher';
import type { StorageEntry, TabTarget } from '../../types';
import { PlusIcon, RefreshIcon, TrashIcon } from '../icons';
import { M3ActionMenu, type M3ActionMenuItem, M3Select, M3SplitCopy } from './M3Menu';

export type StorageSubTab = 'localStorage' | 'sessionStorage' | 'indexedDB' | 'cache';
export type StorageSortBy = 'name' | 'size-desc' | 'size-asc';
export type StorageFilter = 'all' | 'json' | 'token' | 'pinned' | 'frozen' | 'large';

const STORAGE_BAR_MIN_KEY = '__copi_storage_bar_min_v1__';
const STORAGE_COPY_FMT_KEY = '__copi_storage_copy_fmt_v1__';
const QUOTA_APPROX = 5 * 1024 * 1024;
const TOKEN_HINT_RE = /(eyJ[A-Za-z0-9_-]{8,}\.|bearer\s+|token|auth|session|csrf|jwt|api[_-]?key|pk_|sk_)/i;
const FILTER_TABS: ReadonlyArray<readonly [StorageFilter, string]> = [
  ['all', 'All'],
  ['json', 'JSON'],
  ['token', 'Token'],
  ['pinned', 'Pinned'],
  ['frozen', 'Frozen'],
  ['large', '>1KB'],
];

function readStorageBarMin(): boolean {
  try { return window.localStorage.getItem(STORAGE_BAR_MIN_KEY) === '1'; } catch { return false; }
}

function readStorageCopyMode(): StorageCopyMode {
  try {
    const val = window.localStorage.getItem(STORAGE_COPY_FMT_KEY);
    if (STORAGE_COPY_MODES.some((m) => m.id === val)) return val as StorageCopyMode;
  } catch { /* ignore restricted storage */ }
  return 'json';
}

export function matchesStorageFilter(
  entry: StorageEntry,
  filter: StorageFilter,
  isPinned: boolean,
  isFrozen: boolean,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'pinned') return isPinned;
  if (filter === 'frozen') return isFrozen;
  if (filter === 'large') return entry.size >= 1024;
  if (filter === 'token') return TOKEN_HINT_RE.test(entry.key) || TOKEN_HINT_RE.test(entry.value);
  const trimmed = entry.value.trim();
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return false;
  try {
    JSON.parse(trimmed);
    return true;
  } catch {
    return false;
  }
}

export interface StorageToolbarProps {
  dict: I18nDict;
  subTab: StorageSubTab;
  kvArea: 'localStorage' | 'sessionStorage';
  kvList: StorageEntry[];
  filteredCount: number;
  localCount: number;
  sessionCount: number;
  idbDisplayCount: number;
  cacheDisplayCount: number;
  activeBytes: number;
  canCrossTabStorage: boolean;
  tabs: TabTarget[];
  selectedTabId: number | undefined;
  localQuery: string;
  sortBy: StorageSortBy;
  filter: StorageFilter;
  importOpen: boolean;
  onSelectTab: (tabId: number) => void;
  onSwitchKvTab: (next: 'localStorage' | 'sessionStorage') => void;
  onSwitchPane: (next: 'indexedDB' | 'cache') => void;
  onQueryChange: (q: string) => void;
  onSortChange: (sort: StorageSortBy) => void;
  onFilterChange: (filter: StorageFilter) => void;
  onToggleImport: () => void;
  onStartNew: () => void;
  onClearKv: () => void;
  onRefresh: () => void;
  onCopy: (text: string, label?: string) => void;
  onNotify: (msg: string) => void;
}

export function StorageToolbar({
  dict, subTab, kvArea, kvList, filteredCount, localCount, sessionCount, idbDisplayCount, cacheDisplayCount,
  activeBytes, canCrossTabStorage, tabs, selectedTabId, localQuery, sortBy, filter, importOpen,
  onSelectTab, onSwitchKvTab, onSwitchPane, onQueryChange, onSortChange, onFilterChange,
  onToggleImport, onStartNew, onClearKv, onRefresh, onCopy, onNotify,
}: StorageToolbarProps): JSX.Element {
  const [barMin, setBarMin] = useState<boolean>(() => readStorageBarMin());
  const [copyMode, setCopyMode] = useState<StorageCopyMode>(() => readStorageCopyMode());
  const isKvTab = subTab === 'localStorage' || subTab === 'sessionStorage';
  const activeCopyMeta = getStorageCopyMeta(copyMode);
  const targetList = kvList;

  const changeCopyMode = (next: StorageCopyMode) => {
    setCopyMode(next);
    sharedWatcher.withInternalMutation(() => {
      try { window.localStorage.setItem(STORAGE_COPY_FMT_KEY, next); } catch { /* ignore */ }
    });
  };

  const toggleBarMin = () => setBarMin((prev) => {
    const next = !prev;
    sharedWatcher.withInternalMutation(() => {
      try {
        if (next) window.localStorage.setItem(STORAGE_BAR_MIN_KEY, '1');
        else window.localStorage.removeItem(STORAGE_BAR_MIN_KEY);
      } catch { /* ignore */ }
    });
    return next;
  });

  const exportItems: M3ActionMenuItem[] = [
    {
      id: 'download',
      label: `Download ${activeCopyMeta.label}`,
      hint: `.${activeCopyMeta.ext}`,
      disabled: targetList.length === 0,
      onSelect: () => {
        downloadTextFile(`copi-${subTab}.${activeCopyMeta.ext}`, formatStorageForCopy(copyMode, kvArea, targetList), activeCopyMeta.mime);
        onNotify(`Downloaded ${targetList.length} ${subTab} item(s) (.${activeCopyMeta.ext}).`);
      },
    },
    {
      id: 'share',
      label: 'Copy Share string',
      hint: 'copi1:',
      disabled: targetList.length === 0,
      onSelect: async () => onCopy(await encodeShareString(formatStorageForCopy('json', kvArea, targetList)), `Copied share string (${targetList.length} ${subTab} keys)`),
    },
    {
      id: 'import',
      label: importOpen ? 'Hide Import panel' : 'Import JSON / Share',
      onSelect: onToggleImport,
    },
  ];

  const pct = Math.min(100, Math.max(1, (activeBytes / QUOTA_APPROX) * 100));
  const quotaClass = activeBytes > QUOTA_APPROX * 0.85 ? 'error' : activeBytes > QUOTA_APPROX * 0.6 ? 'warn' : '';

  return (
    <div class="copi-toolbar">
      <div class="copi-toolbar-row" style={{ justifyContent: 'space-between' }}>
        <div class="copi-subtabs">
          <button type="button" class={`copi-subtab ${subTab === 'localStorage' ? 'active' : ''}`} onClick={() => onSwitchKvTab('localStorage')}>
            localStorage ({localCount})
          </button>
          <button type="button" class={`copi-subtab ${subTab === 'sessionStorage' ? 'active' : ''}`} onClick={() => onSwitchKvTab('sessionStorage')}>
            sessionStorage ({sessionCount})
          </button>
          <button type="button" class={`copi-subtab ${subTab === 'indexedDB' ? 'active' : ''}`} onClick={() => onSwitchPane('indexedDB')}>
            IndexedDB ({idbDisplayCount})
          </button>
          <button type="button" class={`copi-subtab ${subTab === 'cache' ? 'active' : ''}`} onClick={() => onSwitchPane('cache')}>
            Cache API ({cacheDisplayCount})
          </button>
        </div>
        {!isKvTab && (
          <button type="button" class="copi-btn sm" aria-label={dict.refresh} onClick={onRefresh}><RefreshIcon size={14} /></button>
        )}
      </div>

      {canCrossTabStorage && tabs.length > 0 && (
        <M3Select
          value={String(selectedTabId ?? tabs[0].id)}
          options={tabs.map((t) => ({ value: String(t.id), label: `${t.active ? '[Active] ' : ''}${t.origin}`, hint: t.title.slice(0, 18) }))}
          onChange={(val) => onSelectTab(Number(val))}
          ariaLabel="Target browser tab"
          pill
          sm
          style={{ maxWidth: '100%' }}
        />
      )}

      {isKvTab && (
        <>
          <div class="copi-toolbar-row">
            <input
              class="copi-input copi-search"
              type="text"
              placeholder={`Filter ${subTab}...`}
              value={localQuery}
              onInput={(e) => onQueryChange((e.target as HTMLInputElement).value)}
              style={{ height: '30px', padding: '4px 12px' }}
            />
            <M3Select
              value={sortBy}
              options={[
                { value: 'name', label: 'A-Z' },
                { value: 'size-desc', label: 'Size: High' },
                { value: 'size-asc', label: 'Size: Low' },
              ]}
              onChange={onSortChange}
              ariaLabel="Sort keys"
              title="Sort keys"
              pill
              sm
              alignEnd
              minMenuWidth={136}
            />
            <button type="button" class="copi-btn sm" aria-label={dict.refresh} title={dict.refresh} onClick={onRefresh}>
              <RefreshIcon size={14} />
            </button>
            <button
              type="button"
              class={`copi-btn sm ${barMin ? '' : 'active'}`}
              onClick={toggleBarMin}
              title={barMin ? 'Show filter chips & actions' : 'Collapse filter chips & actions'}
              aria-expanded={!barMin}
            >
              {barMin ? 'Tools' : 'Compact'}
            </button>
          </div>

          {!barMin && (
            <>
              <div class="copi-toolbar-filters">
                <div class="copi-subtabs">
                  {FILTER_TABS.map(([id, label]) => (
                    <button key={id} type="button" class={`copi-subtab ${filter === id ? 'active' : ''}`} onClick={() => onFilterChange(id)}>
                      {label}
                    </button>
                  ))}
                </div>
                <div class="copi-quota-inline" title={`${subTab} usage: ${formatBytes(activeBytes)} of ~5 MB typical browser limit (${filteredCount}/${targetList.length} shown)`}>
                  <span>{formatBytes(activeBytes)} / 5 MB</span>
                  <div class="copi-progress"><div class={`copi-progress-fill ${quotaClass}`} style={{ width: `${pct}%` }} /></div>
                </div>
              </div>

              <div class="copi-toolbar-btns">
                <M3SplitCopy
                  value={copyMode}
                  options={STORAGE_COPY_MODES.map((m) => ({ value: m.id, label: m.label, hint: `.${m.ext}` }))}
                  disabled={targetList.length === 0}
                  copyTitle={`Copy all ${subTab} items as ${activeCopyMeta.label}`}
                  formatAriaLabel="Storage Copy All format"
                  onCopy={() => onCopy(formatStorageForCopy(copyMode, kvArea, targetList), `Copied all ${targetList.length} ${subTab} item(s) as ${activeCopyMeta.label}`)}
                  onChange={changeCopyMode}
                />
                <M3ActionMenu label="Export" items={exportItems} ariaLabel="Storage export and import menu" />
                <button type="button" class="copi-btn primary sm" onClick={onStartNew}>
                  <PlusIcon size={13} /> {dict.add}
                </button>
                <button type="button" class="copi-btn danger sm" disabled={targetList.length === 0} onClick={onClearKv}>
                  <TrashIcon size={13} /> {dict.clear}
                </button>
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
