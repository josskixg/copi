import type { JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { decodeShareString, encodeShareString, inspectShareString } from '../../core/crypto';
import { maskSecretValue } from '../../core/decoders';
import type { I18nDict } from '../../core/i18n';
import { downloadTextFile, formatBytes } from '../../core/page-utils';
import type { CacheBucketInfo, FreezeRule, IndexedDbInfo, StorageEntry, TabTarget } from '../../types';
import { CopyIcon, LinkIcon, LockIcon, PlusIcon, RefreshIcon, StarIcon, TrashIcon } from '../icons';
import { CacheApiPane } from './CacheApiPane';
import { DetailBar, type DetailPaneMode, initialDetailMode } from './DetailBar';
import { IndexedDbPane } from './IndexedDbPane';
import { ValueInspector } from './ValueInspector';

interface StorageTabProps {
  adapter: CopiAdapter;
  dict: I18nDict;
  localEntries: StorageEntry[];
  sessionEntries: StorageEntry[];
  idbCount: number;
  cacheCount: number;
  tabs: TabTarget[];
  selectedTabId: number | undefined;
  onSelectTab: (tabId: number) => void;
  freezeRules: FreezeRule[];
  currentDomain?: string;
  pinnedStorage?: string[];
  maskSecrets?: boolean;
  searchQuery: string;
  onRefresh: () => Promise<void>;
  onToggleStorageFreeze: (target: 'localStorage' | 'sessionStorage', entry: StorageEntry) => Promise<void>;
  onTogglePinStorage?: (area: 'localStorage' | 'sessionStorage', key: string) => void;
  onNotify: (msg: string, undo?: { label: string; run: () => Promise<void> }) => void;
  onCopy: (text: string, label?: string) => void;
}

type StorageSubTab = 'localStorage' | 'sessionStorage' | 'indexedDB' | 'cache';
const QUOTA_APPROX = 5 * 1024 * 1024;

export function StorageTab({
  adapter, dict, localEntries, sessionEntries, idbCount, cacheCount, tabs, selectedTabId,
  onSelectTab, freezeRules, currentDomain = '', pinnedStorage = [], maskSecrets = false,
  searchQuery, onRefresh, onToggleStorageFreeze, onTogglePinStorage, onNotify, onCopy,
}: StorageTabProps): JSX.Element {
  const [subTab, setSubTab] = useState<StorageSubTab>('localStorage');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ key: string; origKey?: string; value: string; isNew: boolean } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importReplace, setImportReplace] = useState(false);
  const [localQuery, setLocalQuery] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'size-desc' | 'size-asc'>('name');
  const [checkedKeys, setCheckedKeys] = useState<Set<string>>(new Set());
  const [detailMode, setDetailMode] = useState<DetailPaneMode>(() => initialDetailMode());
  const importFileRef = useRef<HTMLInputElement | null>(null);
  const [dbs, setDbs] = useState<IndexedDbInfo[]>([]);
  const [cachesList, setCachesList] = useState<CacheBucketInfo[]>([]);

  const loadIdbAndCache = async () => {
    try {
      const [idbList, cacheList] = await Promise.all([
        adapter.listIndexedDbs(selectedTabId),
        adapter.listCacheBuckets(selectedTabId),
      ]);
      setDbs(idbList);
      setCachesList(cacheList);
    } catch { /* Ignore unreachable tab */ }
  };

  useEffect(() => {
    if (subTab === 'indexedDB' || subTab === 'cache') loadIdbAndCache();
  }, [subTab, selectedTabId]);

  const isKvTab = subTab === 'localStorage' || subTab === 'sessionStorage';
  const kvArea: 'localStorage' | 'sessionStorage' = subTab === 'sessionStorage' ? 'sessionStorage' : 'localStorage';
  const kvList = subTab === 'localStorage' ? localEntries : sessionEntries;
  const localBytes = useMemo(() => localEntries.reduce((s, e) => s + e.size, 0), [localEntries]);
  const sessionBytes = useMemo(() => sessionEntries.reduce((s, e) => s + e.size, 0), [sessionEntries]);
  const activeBytes = subTab === 'localStorage' ? localBytes : sessionBytes;

  const storagePinKey = (area: 'localStorage' | 'sessionStorage', key: string) => `${area}|${currentDomain.replace(/^\./, '').toLowerCase()}|${key}`;
  const isStoragePinned = (area: 'localStorage' | 'sessionStorage', key: string) => pinnedStorage.includes(storagePinKey(area, key));
  const isKeyFrozen = (area: 'localStorage' | 'sessionStorage', key: string) =>
    freezeRules.some((r) => r.enabled && r.target === area && r.key === key);

  const filteredKv = useMemo(() => {
    const q = (localQuery.trim() || searchQuery.trim()).toLowerCase();
    const list = !q ? [...kvList] : kvList.filter((e) => e.key.toLowerCase().includes(q) || e.value.toLowerCase().includes(q));
    return list.sort((a, b) => {
      const pa = isStoragePinned(kvArea, a.key) ? 0 : 1;
      const pb = isStoragePinned(kvArea, b.key) ? 0 : 1;
      if (pa !== pb) return pa - pb;
      if (sortBy === 'size-desc') return b.size - a.size;
      if (sortBy === 'size-asc') return a.size - b.size;
      return a.key.localeCompare(b.key);
    });
  }, [kvList, localQuery, searchQuery, sortBy, kvArea, currentDomain, pinnedStorage]);

  const toggleCheckedKey = (key: string) => {
    setCheckedKeys((prev) => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });
  };

  const checkedEntries = useMemo(() => kvList.filter((e) => checkedKeys.has(e.key)), [kvList, checkedKeys]);
  const selectedEntry = useMemo(
    () => (!filteredKv.length ? null : (selectedKey && filteredKv.find((e) => e.key === selectedKey)) || filteredKv[0]),
    [filteredKv, selectedKey],
  );
  const kvAsObject = useMemo(() => Object.fromEntries(kvList.map((e) => [e.key, e.value])), [kvList]);
  const buildStorageJsSnippet = (area: 'localStorage' | 'sessionStorage') =>
    `Object.entries(${JSON.stringify(kvAsObject, null, 2)}).forEach(([k,v])=>${area}.setItem(k,String(v)));`;

  const handleBulkDeleteKv = async () => {
    if (!checkedEntries.length) return;
    const area = kvArea;
    const snap = checkedEntries.map((t) => ({ ...t }));
    for (const t of checkedEntries) await adapter.removeStorageItem(area, t.key, selectedTabId);
    setCheckedKeys(new Set());
    await onRefresh();
    onNotify(`Removed ${snap.length} selected key(s) from ${area}.`, {
      label: dict.undo,
      run: async () => {
        for (const s of snap) await adapter.setStorageItem(area, s.key, s.value, selectedTabId);
        await onRefresh();
        onNotify(`Restored ${snap.length} key(s).`);
      },
    });
  };

  const handleSaveKv = async () => {
    if (!editing || !editing.key.trim()) return onNotify('Key is required.');
    const nextKey = editing.key.trim();
    try {
      if (!editing.isNew && editing.origKey && editing.origKey !== nextKey) {
        await adapter.removeStorageItem(kvArea, editing.origKey, selectedTabId);
      }
      await adapter.setStorageItem(kvArea, nextKey, editing.value, selectedTabId);
      setSelectedKey(nextKey);
      setEditing(null);
      await onRefresh();
      onNotify(`Saved ${kvArea}["${nextKey}"].`);
    } catch (err) {
      onNotify(`Save failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDeleteKv = async (entry: StorageEntry) => {
    const area = kvArea;
    await adapter.removeStorageItem(area, entry.key, selectedTabId);
    setCheckedKeys((prev) => {
      if (!prev.has(entry.key)) return prev;
      const next = new Set(prev);
      next.delete(entry.key);
      return next;
    });
    await onRefresh();
    onNotify(`Removed "${entry.key}" from ${area}.`, {
      label: dict.undo,
      run: async () => {
        await adapter.setStorageItem(area, entry.key, entry.value, selectedTabId);
        await onRefresh();
        onNotify(`Restored "${entry.key}".`);
      },
    });
  };

  const handleClearKv = async () => {
    const area = kvArea;
    const snapshot = [...kvList];
    if (!confirm(`Clear all ${snapshot.length} items from ${area}?`)) return;
    await adapter.clearStorage(area, selectedTabId);
    setCheckedKeys(new Set());
    await onRefresh();
    onNotify(`Cleared ${area}.`, {
      label: dict.undo,
      run: async () => {
        for (const item of snapshot) await adapter.setStorageItem(area, item.key, item.value, selectedTabId);
        await onRefresh();
        onNotify(`Restored ${snapshot.length} items to ${area}.`);
      },
    });
  };

  const handleImportKv = async () => {
    const raw = importText.trim();
    if (!raw) return onNotify(`Paste ${kvArea} JSON or copi1: share string first.`);
    try {
      const decoded = inspectShareString(raw) ? await decodeShareString(raw) : raw;
      const parsed = JSON.parse(decoded) as unknown;
      let map: Record<string, unknown> | null = null;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const obj = parsed as Record<string, unknown>;
        map = obj.format === 'copi-session-bundle' && obj[kvArea] && typeof obj[kvArea] === 'object'
          ? (obj[kvArea] as Record<string, unknown>)
          : obj;
      }
      if (!map) throw new Error('Expected a JSON object { "key": "value" } or Copi Session Bundle.');
      if (importReplace) await adapter.clearStorage(kvArea, selectedTabId);
      const entries = Object.entries(map);
      for (const [k, v] of entries) {
        await adapter.setStorageItem(kvArea, k, typeof v === 'string' ? v : JSON.stringify(v), selectedTabId);
      }
      setImportOpen(false);
      setImportText('');
      await onRefresh();
      onNotify(`Imported ${entries.length} key(s) into ${kvArea}.`);
    } catch (err) {
      onNotify(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const formatEditingJson = (pretty: boolean) => {
    if (!editing) return;
    try {
      const parsed = JSON.parse(editing.value);
      setEditing({ ...editing, value: pretty ? JSON.stringify(parsed, null, 2) : JSON.stringify(parsed) });
    } catch {
      onNotify('Value is not valid JSON.');
    }
  };

  const switchKvTab = (next: 'localStorage' | 'sessionStorage') => {
    setSubTab(next);
    setEditing(null);
    setCheckedKeys(new Set());
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        <div class="copi-subtabs">
          <button type="button" class={`copi-subtab ${subTab === 'localStorage' ? 'active' : ''}`} onClick={() => switchKvTab('localStorage')}>
            localStorage ({localEntries.length})
          </button>
          <button type="button" class={`copi-subtab ${subTab === 'sessionStorage' ? 'active' : ''}`} onClick={() => switchKvTab('sessionStorage')}>
            sessionStorage ({sessionEntries.length})
          </button>
          <button type="button" class={`copi-subtab ${subTab === 'indexedDB' ? 'active' : ''}`} onClick={() => setSubTab('indexedDB')}>
            IndexedDB ({dbs.length || idbCount})
          </button>
          <button type="button" class={`copi-subtab ${subTab === 'cache' ? 'active' : ''}`} onClick={() => setSubTab('cache')}>
            Cache API ({cachesList.length || cacheCount})
          </button>
        </div>

        {adapter.capabilities.canCrossTabStorage && tabs.length > 0 && (
          <select class="copi-select" value={selectedTabId ?? tabs[0].id} onChange={(e) => onSelectTab(Number((e.target as HTMLSelectElement).value))} style={{ maxWidth: '220px' }}>
            {tabs.map((t) => <option key={t.id} value={t.id}>{t.active ? '[Active] ' : ''}{t.origin} ({t.title.slice(0, 22)})</option>)}
          </select>
        )}

        <div class="copi-toolbar-actions">
          {isKvTab ? (
            <>
              <div class="copi-toolbar-row">
                <input
                  class="copi-input"
                  type="text"
                  placeholder={`Filter ${subTab}…`}
                  value={localQuery}
                  onInput={(e) => setLocalQuery((e.target as HTMLInputElement).value)}
                  style={{ flex: '1 1 130px', minWidth: '100px', height: '30px', padding: '4px 10px' }}
                />
                <select class="copi-select" value={sortBy} onChange={(e) => setSortBy((e.target as HTMLSelectElement).value as 'name' | 'size-desc' | 'size-asc')} title="Sort keys" style={{ padding: '3px 8px', height: '30px' }}>
                  <option value="name">A-Z</option>
                  <option value="size-desc">Size: High</option>
                  <option value="size-asc">Size: Low</option>
                </select>
                <button type="button" class="copi-btn sm" aria-label={dict.refresh} onClick={() => onRefresh()}><RefreshIcon /></button>
              </div>
              <div class="copi-toolbar-btns">
                <button type="button" class="copi-btn sm" disabled={kvList.length === 0} onClick={() => onCopy(JSON.stringify(kvAsObject, null, 2), `Copied all ${kvList.length} ${subTab} item(s) as JSON`)}>
                  <CopyIcon /> Copy All
                </button>
                <button
                  type="button"
                  class="copi-btn sm"
                  disabled={kvList.length === 0}
                  title="Copy compressed single-line copi1: share string"
                  onClick={async () => {
                    const token = await encodeShareString(JSON.stringify(kvAsObject));
                    onCopy(token, `Copied compact share string (${kvList.length} ${subTab} keys)`);
                  }}
                >
                  <LinkIcon /> Share
                </button>
                <button type="button" class="copi-btn sm" disabled={kvList.length === 0} onClick={() => onCopy(buildStorageJsSnippet(kvArea), `Copied ${subTab} JS restore snippet`)}>JS</button>
                <button type="button" class="copi-btn sm" disabled={kvList.length === 0} onClick={() => { downloadTextFile(`copi-${subTab}.json`, JSON.stringify(kvAsObject, null, 2), 'application/json'); onNotify(`Downloaded ${kvList.length} ${subTab} item(s).`); }}>.json</button>
                <button type="button" class={`copi-btn sm ${importOpen ? 'primary' : ''}`} onClick={() => setImportOpen((v) => !v)}>Import</button>
                <button type="button" class="copi-btn primary sm" onClick={() => { setEditing({ key: '', value: '', isNew: true }); if (detailMode === 'min') setDetailMode('open'); }}>
                  <PlusIcon /> {dict.add}
                </button>
                <button type="button" class="copi-btn danger sm" disabled={kvList.length === 0} onClick={handleClearKv}><TrashIcon /> {dict.clear}</button>
              </div>
            </>
          ) : (
            <button type="button" class="copi-btn sm" aria-label={dict.refresh} onClick={() => { onRefresh(); loadIdbAndCache(); }}><RefreshIcon /></button>
          )}
        </div>
      </div>

      {isKvTab && importOpen && (
        <div class="copi-card" style={{ margin: '10px 14px 0', flexShrink: 0 }}>
          <div class="copi-card-title">
            <span>Import JSON into {subTab}</span>
            <div style={{ display: 'flex', gap: '6px' }}>
              <input
                ref={importFileRef}
                type="file"
                accept=".json,.txt"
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
          <textarea class="copi-textarea" style={{ minHeight: '92px', marginBottom: '8px' }} placeholder='{"theme":"dark","token":"..."} or Copi Session Bundle JSON' value={importText} onInput={(e) => setImportText((e.target as HTMLTextAreaElement).value)} />
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <label class="copi-check">
              <input type="checkbox" checked={importReplace} onChange={(e) => setImportReplace((e.target as HTMLInputElement).checked)} />
              {dict.replaceExisting}
            </label>
            <button type="button" class="copi-btn primary sm" onClick={handleImportKv}>{dict.importNow}</button>
          </div>
        </div>
      )}

      {isKvTab && (
        <div class="copi-quota-strip">
          <div class="copi-quota-row">
            <span>{subTab} usage: <b>{formatBytes(activeBytes)}</b> / ~5 MB typical limit</span>
            <span>{kvList.length} keys</span>
          </div>
          <div class="copi-progress">
            <div class={`copi-progress-fill ${activeBytes > QUOTA_APPROX * 0.85 ? 'error' : activeBytes > QUOTA_APPROX * 0.6 ? 'warn' : ''}`} style={{ width: `${Math.min(100, Math.max(1, (activeBytes / QUOTA_APPROX) * 100))}%` }} />
          </div>
        </div>
      )}

      {isKvTab && checkedKeys.size > 0 && (
        <div class="copi-bulk-bar">
          <span class="copi-badge amber">{checkedKeys.size} {dict.selectedCount}</span>
          <button
            type="button"
            class="copi-btn sm"
            onClick={() => {
              const obj = Object.fromEntries(checkedEntries.map((e) => [e.key, e.value]));
              onCopy(JSON.stringify(obj, null, 2), `Copied ${checkedEntries.length} selected key(s) JSON`);
            }}
          >
            <CopyIcon /> JSON
          </button>
          <button
            type="button"
            class="copi-btn sm"
            onClick={async () => {
              const obj = Object.fromEntries(checkedEntries.map((e) => [e.key, e.value]));
              onCopy(await encodeShareString(JSON.stringify(obj)), `Copied ${checkedEntries.length} selected key(s) copi1:`);
            }}
          >
            <LinkIcon /> Share
          </button>
          <button type="button" class="copi-btn danger sm" onClick={handleBulkDeleteKv}><TrashIcon /> {dict.deleteSelected}</button>
          <button type="button" class="copi-btn sm" style={{ marginLeft: 'auto' }} onClick={() => setCheckedKeys(new Set())}>{dict.cancel}</button>
        </div>
      )}

      {isKvTab && (
        <div class={`copi-split detail-${detailMode}`}>
          <div class="copi-list-pane">
            {filteredKv.length === 0 ? (
              <div class="copi-empty">No items in {subTab}.</div>
            ) : (
              filteredKv.map((entry) => {
                const frozen = isKeyFrozen(kvArea, entry.key);
                const pinned = isStoragePinned(kvArea, entry.key);
                const selected = !editing && selectedEntry?.key === entry.key;
                return (
                  <div key={entry.key} class={`copi-row ${selected ? 'selected' : ''}`} onClick={() => { setEditing(null); setSelectedKey(entry.key); if (detailMode === 'min') setDetailMode('open'); }}>
                    <div class="copi-row-top">
                      <input type="checkbox" class="copi-row-check" checked={checkedKeys.has(entry.key)} onClick={(e) => e.stopPropagation()} onChange={() => toggleCheckedKey(entry.key)} aria-label={`Select ${entry.key}`} />
                      <span class="copi-row-name">{entry.key}</span>
                      <span style={{ marginLeft: 'auto', fontSize: '10.5px', color: 'var(--md-on-surface-muted)', fontVariantNumeric: 'tabular-nums' }}>{entry.size} B</span>
                      {onTogglePinStorage && (
                        <button type="button" class={`copi-row-pin ${pinned ? 'pinned' : ''}`} title={pinned ? `Unpin "${entry.key}"` : `Pin "${entry.key}" to top`} aria-label={`Pin ${entry.key}`} onClick={(e) => { e.stopPropagation(); onTogglePinStorage(kvArea, entry.key); }}>
                          <StarIcon size={13} filled={pinned} />
                        </button>
                      )}
                      <button type="button" class="copi-row-copy" title={`Copy "${entry.key}" value`} aria-label={`Copy ${entry.key}`} onClick={(e) => { e.stopPropagation(); onCopy(entry.value, `Copied "${entry.key}"`); }}>
                        <CopyIcon size={13} />
                      </button>
                    </div>
                    <div class="copi-row-val">{entry.value ? (maskSecrets ? maskSecretValue(entry.value) : entry.value) : '(empty)'}</div>
                    {frozen && <div class="copi-row-badges"><span class="copi-badge sky">{dict.frozen}</span></div>}
                  </div>
                );
              })
            )}
          </div>
          <div class="copi-detail-pane">
            <DetailBar
              label={editing ? (editing.isNew ? `New ${subTab}` : `Edit: ${editing.key}`) : selectedEntry ? selectedEntry.key : 'Detail'}
              mode={detailMode}
              onModeChange={setDetailMode}
              onQuickCopy={selectedEntry ? () => onCopy(selectedEntry.value, `Copied "${selectedEntry.key}"`) : undefined}
              quickCopyTitle={selectedEntry ? `Copy "${selectedEntry.key}" value` : 'Copy'}
            />
            <div class="copi-detail-content">
              {editing ? (
                <div class="copi-card">
                  <div class="copi-card-title">
                    <span>{editing.isNew ? `Add ${subTab}` : `${dict.edit} ${editing.key}`}</span>
                    <button type="button" class="copi-btn sm" onClick={() => setEditing(null)}>{dict.cancel}</button>
                  </div>
                  <div class="copi-form-grid">
                    <label class="copi-field full">
                      <span class="copi-label">Key {!editing.isNew && '(edit to rename)'}</span>
                      <input class="copi-input" value={editing.key} onInput={(e) => setEditing({ ...editing, key: (e.target as HTMLInputElement).value })} />
                    </label>
                    <label class="copi-field full">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span class="copi-label">Value</span>
                        <button type="button" class="copi-btn sm" style={{ marginLeft: 'auto', minHeight: '22px', padding: '0 8px', fontSize: '11px' }} onClick={() => formatEditingJson(true)}>Prettify JSON</button>
                        <button type="button" class="copi-btn sm" style={{ minHeight: '22px', padding: '0 8px', fontSize: '11px' }} onClick={() => formatEditingJson(false)}>Minify</button>
                      </div>
                      <textarea class="copi-textarea" style={{ minHeight: '140px' }} value={editing.value} onInput={(e) => setEditing({ ...editing, value: (e.target as HTMLTextAreaElement).value })} />
                    </label>
                  </div>
                  <div style={{ marginTop: '10px' }}>
                    <button type="button" class="copi-btn primary" onClick={handleSaveKv}>{dict.save}</button>
                  </div>
                </div>
              ) : selectedEntry ? (
                <div>
                  <div class="copi-card">
                    <div class="copi-card-title">
                      <span style={{ color: 'var(--md-primary)', textTransform: 'none', fontSize: '13.5px', fontFamily: 'var(--md-mono)' }}>{selectedEntry.key}</span>
                      <div style={{ display: 'flex', gap: '5px' }}>
                        <button type="button" class={`copi-btn sm ${isKeyFrozen(kvArea, selectedEntry.key) ? 'primary' : ''}`} onClick={() => onToggleStorageFreeze(kvArea, selectedEntry)}>
                          <LockIcon locked={isKeyFrozen(kvArea, selectedEntry.key)} />
                          {isKeyFrozen(kvArea, selectedEntry.key) ? dict.frozen : dict.freeze}
                        </button>
                        <button type="button" class="copi-btn sm" onClick={() => onCopy(`${kvArea}.setItem(${JSON.stringify(selectedEntry.key)}, ${JSON.stringify(selectedEntry.value)});`, `Copied ${kvArea}.setItem snippet`)}>
                          <CopyIcon /> JS
                        </button>
                        <button type="button" class="copi-btn sm" onClick={() => { setEditing({ key: selectedEntry.key, origKey: selectedEntry.key, value: selectedEntry.value, isNew: false }); if (detailMode === 'min') setDetailMode('open'); }}>
                          {dict.edit}
                        </button>
                        <button type="button" class="copi-btn sm" onClick={() => { setEditing({ key: `${selectedEntry.key}_copy`, value: selectedEntry.value, isNew: true }); if (detailMode === 'min') setDetailMode('open'); }}>
                          {dict.clone}
                        </button>
                        <button type="button" class="copi-btn danger sm" aria-label={dict.delete} onClick={() => handleDeleteKv(selectedEntry)}><TrashIcon /></button>
                      </div>
                    </div>
                    <div style={{ fontSize: '11.5px', color: 'var(--md-on-surface-muted)' }}>Area: {subTab} · Size: {selectedEntry.size} chars</div>
                  </div>
                  <ValueInspector value={selectedEntry.value} maskSecrets={maskSecrets} onCopy={onCopy} />
                </div>
              ) : (
                <div class="copi-empty">Select a key to inspect &amp; auto-decode.</div>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'indexedDB' && (
        <IndexedDbPane adapter={adapter} dict={dict} dbs={dbs} selectedTabId={selectedTabId} detailMode={detailMode} onDetailModeChange={setDetailMode} onReload={loadIdbAndCache} onNotify={onNotify} onCopy={onCopy} />
      )}
      {subTab === 'cache' && (
        <CacheApiPane adapter={adapter} cachesList={cachesList} selectedTabId={selectedTabId} detailMode={detailMode} onDetailModeChange={setDetailMode} onReload={loadIdbAndCache} onNotify={onNotify} onCopy={onCopy} />
      )}
    </div>
  );
}
