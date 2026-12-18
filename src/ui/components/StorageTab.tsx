import type { JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { maskSecretValue } from '../../core/decoders';
import type { I18nDict } from '../../core/i18n';
import { downloadTextFile, formatBytes } from '../../core/page-utils';
import type {
  CacheBucketInfo,
  FreezeRule,
  IndexedDbInfo,
  IndexedDbRecord,
  StorageEntry,
  TabTarget,
} from '../../types';
import { CopyIcon, LockIcon, PlusIcon, RefreshIcon, TrashIcon } from '../icons';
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
  maskSecrets?: boolean;
  searchQuery: string;
  onRefresh: () => Promise<void>;
  onToggleStorageFreeze: (target: 'localStorage' | 'sessionStorage', entry: StorageEntry) => Promise<void>;
  onNotify: (msg: string, undo?: { label: string; run: () => Promise<void> }) => void;
  onCopy: (text: string, label?: string) => void;
}

type StorageSubTab = 'localStorage' | 'sessionStorage' | 'indexedDB' | 'cache';

export function StorageTab({
  adapter,
  dict,
  localEntries,
  sessionEntries,
  idbCount,
  cacheCount,
  tabs,
  selectedTabId,
  onSelectTab,
  freezeRules,
  maskSecrets = false,
  searchQuery,
  onRefresh,
  onToggleStorageFreeze,
  onNotify,
  onCopy,
}: StorageTabProps): JSX.Element {
  const [subTab, setSubTab] = useState<StorageSubTab>('localStorage');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ key: string; value: string; isNew: boolean } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [importReplace, setImportReplace] = useState(false);
  const importFileRef = useRef<HTMLInputElement | null>(null);
  const idbImportRef = useRef<HTMLInputElement | null>(null);

  const [dbs, setDbs] = useState<IndexedDbInfo[]>([]);
  const [activeDb, setActiveDb] = useState<string | null>(null);
  const [activeStore, setActiveStore] = useState<string | null>(null);
  const [records, setRecords] = useState<IndexedDbRecord[]>([]);
  const [selectedRecordIdx, setSelectedRecordIdx] = useState<number>(0);
  const [idbSearch, setIdbSearch] = useState('');
  const [idbEditor, setIdbEditor] = useState<{ text: string; rawKey?: IDBValidKey } | null>(null);

  const [cachesList, setCachesList] = useState<CacheBucketInfo[]>([]);
  const [activeCache, setActiveCache] = useState<string | null>(null);

  const loadIdbAndCache = async () => {
    try {
      const [idbList, cacheList] = await Promise.all([
        adapter.listIndexedDbs(selectedTabId),
        adapter.listCacheBuckets(selectedTabId),
      ]);
      setDbs(idbList);
      setCachesList(cacheList);
      if (idbList.length > 0 && !activeDb) {
        const firstDb = idbList[0];
        setActiveDb(firstDb.name);
        if (firstDb.stores.length > 0) setActiveStore(firstDb.stores[0].name);
      }
      if (cacheList.length > 0 && !activeCache) {
        setActiveCache(cacheList[0].name);
      }
    } catch {
      // Ignore unreachable tab
    }
  };

  useEffect(() => {
    if (subTab === 'indexedDB' || subTab === 'cache') {
      loadIdbAndCache();
    }
  }, [subTab, selectedTabId]);

  useEffect(() => {
    if (subTab === 'indexedDB' && activeDb && activeStore) {
      adapter
        .readIndexedDbRecords(activeDb, activeStore, selectedTabId)
        .then((recs) => {
          setRecords(recs);
          setSelectedRecordIdx(0);
          setIdbEditor(null);
        })
        .catch(() => setRecords([]));
    }
  }, [subTab, activeDb, activeStore, selectedTabId]);

  const kvList = subTab === 'localStorage' ? localEntries : sessionEntries;
  const localBytes = useMemo(() => localEntries.reduce((s, e) => s + e.size, 0), [localEntries]);
  const sessionBytes = useMemo(() => sessionEntries.reduce((s, e) => s + e.size, 0), [sessionEntries]);
  const activeBytes = subTab === 'localStorage' ? localBytes : sessionBytes;
  const QUOTA_APPROX = 5 * 1024 * 1024;

  const filteredKv = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return kvList;
    return kvList.filter((e) => e.key.toLowerCase().includes(q) || e.value.toLowerCase().includes(q));
  }, [kvList, searchQuery]);

  const filteredRecords = useMemo(() => {
    const q = idbSearch.trim().toLowerCase();
    if (!q) return records;
    return records.filter(
      (r) => r.key.toLowerCase().includes(q) || JSON.stringify(r.value).toLowerCase().includes(q),
    );
  }, [records, idbSearch]);

  const selectedEntry = useMemo(() => {
    if (!filteredKv.length) return null;
    if (selectedKey) {
      const found = filteredKv.find((e) => e.key === selectedKey);
      if (found) return found;
    }
    return filteredKv[0];
  }, [filteredKv, selectedKey]);

  const isKeyFrozen = (area: 'localStorage' | 'sessionStorage', key: string) =>
    freezeRules.some((r) => r.enabled && r.target === area && r.key === key);

  const handleSaveKv = async () => {
    if (!editing || !editing.key.trim()) {
      onNotify('Key is required.');
      return;
    }
    const area = subTab === 'sessionStorage' ? 'sessionStorage' : 'localStorage';
    try {
      await adapter.setStorageItem(area, editing.key.trim(), editing.value, selectedTabId);
      setEditing(null);
      await onRefresh();
      onNotify(`Saved ${area}["${editing.key.trim()}"].`);
    } catch (err) {
      onNotify(`Save failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDeleteKv = async (entry: StorageEntry) => {
    const area = subTab === 'sessionStorage' ? 'sessionStorage' : 'localStorage';
    await adapter.removeStorageItem(area, entry.key, selectedTabId);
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
    const area = subTab === 'sessionStorage' ? 'sessionStorage' : 'localStorage';
    const snapshot = [...kvList];
    if (!confirm(`Clear all ${snapshot.length} items from ${area}?`)) return;
    await adapter.clearStorage(area, selectedTabId);
    await onRefresh();
    onNotify(`Cleared ${area}.`, {
      label: dict.undo,
      run: async () => {
        for (const item of snapshot) {
          await adapter.setStorageItem(area, item.key, item.value, selectedTabId);
        }
        await onRefresh();
        onNotify(`Restored ${snapshot.length} items to ${area}.`);
      },
    });
  };

  const handleImportIdbFile = async (e: Event) => {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file || !activeDb) return;
    try {
      const parsed = JSON.parse(await file.text()) as unknown;
      let count = 0;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && 'stores' in parsed) {
        const stores = (parsed as { stores: Record<string, unknown[]> }).stores;
        for (const [storeName, rows] of Object.entries(stores)) {
          if (!Array.isArray(rows)) continue;
          for (const row of rows) {
            const val = row && typeof row === 'object' && 'value' in row ? (row as { value: unknown }).value : row;
            const rawKey = row && typeof row === 'object' && 'key' in row ? ((row as { key: unknown }).key as IDBValidKey) : undefined;
            await adapter.putIndexedDbRecord(activeDb, storeName, val, rawKey, selectedTabId);
            count++;
          }
        }
      } else if (Array.isArray(parsed) && activeStore) {
        for (const row of parsed) {
          const val = row && typeof row === 'object' && 'value' in row && 'key' in row ? (row as { value: unknown }).value : row;
          const rawKey = row && typeof row === 'object' && 'value' in row && 'key' in row ? ((row as { key: unknown }).key as IDBValidKey) : undefined;
          await adapter.putIndexedDbRecord(activeDb, activeStore, val, rawKey, selectedTabId);
          count++;
        }
      } else {
        throw new Error('Expected exported store array JSON or Full DB { stores: ... } JSON.');
      }
      if (activeStore) {
        const recs = await adapter.readIndexedDbRecords(activeDb, activeStore, selectedTabId);
        setRecords(recs);
      }
      await loadIdbAndCache();
      onNotify(`Imported ${count} IndexedDB record(s) into "${activeDb}".`);
    } catch (err) {
      onNotify(`IndexedDB import failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleSaveIdbJson = async () => {
    if (!activeDb || !activeStore || idbEditor === null) return;
    try {
      const parsed = JSON.parse(idbEditor.text);
      await adapter.putIndexedDbRecord(activeDb, activeStore, parsed, idbEditor.rawKey, selectedTabId);
      setIdbEditor(null);
      const recs = await adapter.readIndexedDbRecords(activeDb, activeStore, selectedTabId);
      setRecords(recs);
      onNotify('IndexedDB record saved.');
    } catch (err) {
      onNotify(`Invalid JSON / save failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const kvAsObject = useMemo(() => {
    const obj: Record<string, string> = {};
    for (const item of kvList) obj[item.key] = item.value;
    return obj;
  }, [kvList]);

  const buildStorageJsSnippet = (area: 'localStorage' | 'sessionStorage') =>
    `Object.entries(${JSON.stringify(kvAsObject, null, 2)}).forEach(([k,v])=>${area}.setItem(k,String(v)));`;

  const handleImportKv = async () => {
    const area = subTab === 'sessionStorage' ? 'sessionStorage' : 'localStorage';
    const raw = importText.trim();
    if (!raw) {
      onNotify(`Paste ${area} JSON first.`);
      return;
    }
    try {
      const parsed = JSON.parse(raw) as unknown;
      let map: Record<string, unknown> | null = null;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        const obj = parsed as Record<string, unknown>;
        if (obj.format === 'copi-session-bundle' && obj[area] && typeof obj[area] === 'object') {
          map = obj[area] as Record<string, unknown>;
        } else {
          map = obj;
        }
      }
      if (!map) throw new Error('Expected a JSON object { "key": "value" } or Copi Session Bundle.');
      if (importReplace) {
        await adapter.clearStorage(area, selectedTabId);
      }
      const entries = Object.entries(map);
      for (const [k, v] of entries) {
        await adapter.setStorageItem(area, k, typeof v === 'string' ? v : JSON.stringify(v), selectedTabId);
      }
      setImportOpen(false);
      setImportText('');
      await onRefresh();
      onNotify(`Imported ${entries.length} key(s) into ${area}.`);
    } catch (err) {
      onNotify(`Import failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const activeCacheBucket = cachesList.find((c) => c.name === activeCache) ?? cachesList[0] ?? null;
  const activeRecord = filteredRecords[selectedRecordIdx] ?? filteredRecords[0] ?? null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        <div class="copi-subtabs">
          <button
            type="button"
            class={`copi-subtab ${subTab === 'localStorage' ? 'active' : ''}`}
            onClick={() => { setSubTab('localStorage'); setEditing(null); }}
          >
            localStorage ({localEntries.length})
          </button>
          <button
            type="button"
            class={`copi-subtab ${subTab === 'sessionStorage' ? 'active' : ''}`}
            onClick={() => { setSubTab('sessionStorage'); setEditing(null); }}
          >
            sessionStorage ({sessionEntries.length})
          </button>
          <button
            type="button"
            class={`copi-subtab ${subTab === 'indexedDB' ? 'active' : ''}`}
            onClick={() => setSubTab('indexedDB')}
          >
            IndexedDB ({dbs.length || idbCount})
          </button>
          <button
            type="button"
            class={`copi-subtab ${subTab === 'cache' ? 'active' : ''}`}
            onClick={() => setSubTab('cache')}
          >
            Cache API ({cachesList.length || cacheCount})
          </button>
        </div>

        {adapter.capabilities.canCrossTabStorage && tabs.length > 0 && (
          <select
            class="copi-select"
            value={selectedTabId ?? tabs[0].id}
            onChange={(e) => onSelectTab(Number((e.target as HTMLSelectElement).value))}
            style={{ maxWidth: '220px' }}
          >
            {tabs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.active ? '★ ' : ''}{t.origin} — {t.title.slice(0, 22)}
              </option>
            ))}
          </select>
        )}

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
          {(subTab === 'localStorage' || subTab === 'sessionStorage') && (
            <>
              <button
                type="button"
                class="copi-btn sm"
                disabled={kvList.length === 0}
                onClick={() => onCopy(JSON.stringify(kvAsObject, null, 2), `Copied all ${kvList.length} ${subTab} item(s) as JSON`)}
              >
                <CopyIcon /> Copy All
              </button>
              <button
                type="button"
                class="copi-btn sm"
                disabled={kvList.length === 0}
                onClick={() => onCopy(buildStorageJsSnippet(subTab), `Copied ${subTab} JS restore snippet`)}
              >
                JS
              </button>
              <button
                type="button"
                class="copi-btn sm"
                disabled={kvList.length === 0}
                onClick={() => {
                  downloadTextFile(`copi-${subTab}.json`, JSON.stringify(kvAsObject, null, 2), 'application/json');
                  onNotify(`Downloaded ${kvList.length} ${subTab} item(s).`);
                }}
              >
                .json
              </button>
              <button
                type="button"
                class={`copi-btn sm ${importOpen ? 'primary' : ''}`}
                onClick={() => setImportOpen((v) => !v)}
              >
                Import
              </button>
              <button
                type="button"
                class="copi-btn primary sm"
                onClick={() => setEditing({ key: '', value: '', isNew: true })}
              >
                <PlusIcon /> {dict.add}
              </button>
              <button type="button" class="copi-btn danger sm" disabled={kvList.length === 0} onClick={handleClearKv}>
                <TrashIcon /> {dict.clear}
              </button>
            </>
          )}
          <button
            type="button"
            class="copi-btn sm"
            aria-label={dict.refresh}
            onClick={() => {
              onRefresh();
              if (subTab === 'indexedDB' || subTab === 'cache') loadIdbAndCache();
            }}
          >
            <RefreshIcon />
          </button>
        </div>
      </div>

      {(subTab === 'localStorage' || subTab === 'sessionStorage') && importOpen && (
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
            style={{ minHeight: '92px', marginBottom: '8px' }}
            placeholder='{"theme":"dark","token":"..."} or Copi Session Bundle JSON'
            value={importText}
            onInput={(e) => setImportText((e.target as HTMLTextAreaElement).value)}
          />
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
            <label class="copi-check">
              <input type="checkbox" checked={importReplace} onChange={(e) => setImportReplace((e.target as HTMLInputElement).checked)} />
              {dict.replaceExisting}
            </label>
            <button type="button" class="copi-btn primary sm" onClick={handleImportKv}>{dict.importNow}</button>
          </div>
        </div>
      )}

      {(subTab === 'localStorage' || subTab === 'sessionStorage') && (
        <div class="copi-quota-strip">
          <div class="copi-quota-row">
            <span>{subTab} usage: <b>{formatBytes(activeBytes)}</b> / ~5 MB typical limit</span>
            <span>{kvList.length} keys</span>
          </div>
          <div class="copi-progress">
            <div
              class={`copi-progress-fill ${activeBytes > QUOTA_APPROX * 0.85 ? 'error' : activeBytes > QUOTA_APPROX * 0.6 ? 'warn' : ''}`}
              style={{ width: `${Math.min(100, Math.max(1, (activeBytes / QUOTA_APPROX) * 100))}%` }}
            />
          </div>
        </div>
      )}

      {(subTab === 'localStorage' || subTab === 'sessionStorage') && (
        <div class="copi-split">
          <div class="copi-list-pane">
            {filteredKv.length === 0 ? (
              <div class="copi-empty">No items in {subTab}.</div>
            ) : (
              filteredKv.map((entry) => {
                const frozen = isKeyFrozen(subTab, entry.key);
                const selected = !editing && selectedEntry?.key === entry.key;
                return (
                  <div
                    key={entry.key}
                    class={`copi-row ${selected ? 'selected' : ''}`}
                    onClick={() => { setEditing(null); setSelectedKey(entry.key); }}
                  >
                    <div class="copi-row-top">
                      <span class="copi-row-name">{entry.key}</span>
                      <span style={{ marginLeft: 'auto', fontSize: '10.5px', color: 'var(--md-on-surface-muted)', fontVariantNumeric: 'tabular-nums' }}>
                        {entry.size} B
                      </span>
                    </div>
                    <div class="copi-row-val">{entry.value ? (maskSecrets ? maskSecretValue(entry.value) : entry.value) : '(empty)'}</div>
                    {frozen && (
                      <div class="copi-row-badges">
                        <span class="copi-badge sky">{dict.frozen}</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
          <div class="copi-detail-pane">
            {editing ? (
              <div class="copi-card">
                <div class="copi-card-title">
                  <span>{editing.isNew ? `Add ${subTab}` : `${dict.edit} ${editing.key}`}</span>
                  <button type="button" class="copi-btn sm" onClick={() => setEditing(null)}>{dict.cancel}</button>
                </div>
                <div class="copi-form-grid">
                  <label class="copi-field full">
                    <span class="copi-label">Key</span>
                    <input
                      class="copi-input"
                      value={editing.key}
                      disabled={!editing.isNew}
                      onInput={(e) => setEditing({ ...editing, key: (e.target as HTMLInputElement).value })}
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
                      style={{ minHeight: '140px' }}
                      value={editing.value}
                      onInput={(e) => setEditing({ ...editing, value: (e.target as HTMLTextAreaElement).value })}
                    />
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
                    <span style={{ color: 'var(--md-primary)', textTransform: 'none', fontSize: '13.5px', fontFamily: 'var(--md-mono)' }}>
                      {selectedEntry.key}
                    </span>
                    <div style={{ display: 'flex', gap: '5px' }}>
                      <button
                        type="button"
                        class={`copi-btn sm ${isKeyFrozen(subTab, selectedEntry.key) ? 'primary' : ''}`}
                        onClick={() => onToggleStorageFreeze(subTab, selectedEntry)}
                      >
                        <LockIcon locked={isKeyFrozen(subTab, selectedEntry.key)} />
                        {isKeyFrozen(subTab, selectedEntry.key) ? dict.frozen : dict.freeze}
                      </button>
                      <button
                        type="button"
                        class="copi-btn sm"
                        onClick={() =>
                          onCopy(
                            `${subTab}.setItem(${JSON.stringify(selectedEntry.key)}, ${JSON.stringify(selectedEntry.value)});`,
                            `Copied ${subTab}.setItem snippet`,
                          )
                        }
                      >
                        <CopyIcon /> JS
                      </button>
                      <button
                        type="button"
                        class="copi-btn sm"
                        onClick={() => setEditing({ key: selectedEntry.key, value: selectedEntry.value, isNew: false })}
                      >
                        {dict.edit}
                      </button>
                      <button type="button" class="copi-btn danger sm" aria-label={dict.delete} onClick={() => handleDeleteKv(selectedEntry)}>
                        <TrashIcon />
                      </button>
                    </div>
                  </div>
                  <div style={{ fontSize: '11.5px', color: 'var(--md-on-surface-muted)' }}>
                    Area: {subTab} · Size: {selectedEntry.size} chars
                  </div>
                </div>
                <ValueInspector value={selectedEntry.value} maskSecrets={maskSecrets} onCopy={onCopy} />
              </div>
            ) : (
              <div class="copi-empty">Select a key to inspect &amp; auto-decode.</div>
            )}
          </div>
        </div>
      )}

      {subTab === 'indexedDB' && (
        <div class="copi-split">
          <div class="copi-list-pane">
            {dbs.length === 0 ? (
              <div class="copi-empty">No IndexedDB databases found.</div>
            ) : (
              dbs.map((db) => (
                <div key={db.name} class="copi-card" style={{ padding: '10px', marginBottom: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                    <b style={{ fontFamily: 'var(--md-mono)', fontSize: '12px' }}>{db.name}</b>
                    <span class="copi-badge muted">v{db.version}</span>
                    <button
                      type="button"
                      class="copi-btn danger sm"
                      style={{ marginLeft: 'auto' }}
                      aria-label={`Delete ${db.name}`}
                      onClick={async () => {
                        if (!confirm(`Delete IndexedDB database "${db.name}"?`)) return;
                        await adapter.deleteIndexedDbDatabase(db.name, selectedTabId);
                        await loadIdbAndCache();
                        setRecords([]);
                        onNotify(`Deleted DB "${db.name}".`);
                      }}
                    >
                      <TrashIcon />
                    </button>
                  </div>
                  {db.stores.map((s) => (
                    <div
                      key={s.name}
                      class={`copi-row ${activeDb === db.name && activeStore === s.name ? 'selected' : ''}`}
                      onClick={() => {
                        setActiveDb(db.name);
                        setActiveStore(s.name);
                      }}
                    >
                      <div class="copi-row-top">
                        <span class="copi-row-name">{s.name}</span>
                        <span class="copi-badge violet" style={{ marginLeft: 'auto' }}>{s.count} rows</span>
                      </div>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
          <div class="copi-detail-pane">
            {activeDb && activeStore ? (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
                  <span style={{ fontFamily: 'var(--md-mono)', fontWeight: 600, color: 'var(--md-primary)' }}>
                    {activeDb} / {activeStore}
                  </span>
                  <input
                    class="copi-input"
                    placeholder="Filter records…"
                    value={idbSearch}
                    onInput={(e) => setIdbSearch((e.target as HTMLInputElement).value)}
                    style={{ maxWidth: '160px', padding: '5px 10px', marginLeft: 'auto' }}
                  />
                  <button
                    type="button"
                    class="copi-btn sm"
                    onClick={() => onCopy(JSON.stringify(filteredRecords.map((r) => r.value), null, 2), 'Store JSON copied')}
                  >
                    <CopyIcon /> Export
                  </button>
                  <button
                    type="button"
                    class="copi-btn sm"
                    onClick={() => {
                      downloadTextFile(
                        `copi-idb-${activeDb}-${activeStore}.json`,
                        JSON.stringify(filteredRecords.map((r) => ({ key: r.key, value: r.value })), null, 2),
                        'application/json',
                      );
                      onNotify(`Downloaded ${filteredRecords.length} record(s).`);
                    }}
                  >
                    .json
                  </button>
                  <button
                    type="button"
                    class="copi-btn sm"
                    onClick={async () => {
                      const info = dbs.find((d) => d.name === activeDb);
                      if (!info) return;
                      const dump: Record<string, unknown[]> = {};
                      for (const st of info.stores) {
                        const recs = await adapter.readIndexedDbRecords(info.name, st.name, selectedTabId).catch(() => []);
                        dump[st.name] = recs.map((r) => ({ key: r.key, value: r.value }));
                      }
                      downloadTextFile(
                        `copi-idb-db-${info.name}.json`,
                        JSON.stringify({ database: info.name, version: info.version, exportedAt: new Date().toISOString(), stores: dump }, null, 2),
                        'application/json',
                      );
                      onNotify(`Exported DB "${info.name}" (${info.stores.length} stores).`);
                    }}
                  >
                    Full DB
                  </button>
                  <input
                    ref={idbImportRef}
                    type="file"
                    accept=".json"
                    style={{ display: 'none' }}
                    onChange={handleImportIdbFile}
                  />
                  <button
                    type="button"
                    class="copi-btn sm"
                    onClick={() => idbImportRef.current?.click()}
                  >
                    Import
                  </button>
                  <button
                    type="button"
                    class="copi-btn primary sm"
                    onClick={() => setIdbEditor({ text: '{\n  \n}' })}
                  >
                    <PlusIcon /> Put
                  </button>
                </div>

                {idbEditor !== null && (
                  <div class="copi-card">
                    <div class="copi-card-title">
                      <span>Edit / Put IndexedDB Record (JSON){idbEditor.rawKey !== undefined ? ` · key: ${String(idbEditor.rawKey)}` : ''}</span>
                      <button type="button" class="copi-btn sm" onClick={() => setIdbEditor(null)}>{dict.cancel}</button>
                    </div>
                    <textarea
                      class="copi-textarea"
                      style={{ minHeight: '130px' }}
                      value={idbEditor.text}
                      onInput={(e) => setIdbEditor({ ...idbEditor, text: (e.target as HTMLTextAreaElement).value })}
                    />
                    <div style={{ marginTop: '8px' }}>
                      <button type="button" class="copi-btn primary sm" onClick={handleSaveIdbJson}>{dict.save}</button>
                    </div>
                  </div>
                )}

                {filteredRecords.length === 0 ? (
                  <div class="copi-empty">No matching records.</div>
                ) : (
                  <div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '10px' }}>
                      {filteredRecords.map((r, i) => (
                        <button
                          key={`${r.key}-${i}`}
                          type="button"
                          class={`copi-btn sm ${activeRecord?.key === r.key ? 'primary' : ''}`}
                          onClick={() => {
                            setSelectedRecordIdx(i);
                            setIdbEditor(null);
                          }}
                        >
                          key: {r.key}
                        </button>
                      ))}
                    </div>
                    {activeRecord && (
                      <div class="copi-card">
                        <div class="copi-card-title">
                          <span>Record key: {activeRecord.key}</span>
                          <div style={{ display: 'flex', gap: '5px' }}>
                            <button
                              type="button"
                              class="copi-btn sm"
                              onClick={() =>
                                setIdbEditor({
                                  text: JSON.stringify(activeRecord.value, null, 2),
                                  rawKey: activeRecord.rawKey as IDBValidKey,
                                })
                              }
                            >
                              {dict.edit}
                            </button>
                            <button
                              type="button"
                              class="copi-btn sm"
                              onClick={() => onCopy(JSON.stringify(activeRecord.value, null, 2), 'Record JSON copied')}
                            >
                              <CopyIcon />
                            </button>
                            <button
                              type="button"
                              class="copi-btn danger sm"
                              aria-label={dict.delete}
                              onClick={async () => {
                                await adapter.deleteIndexedDbRecord(
                                  activeDb,
                                  activeStore,
                                  activeRecord.rawKey as IDBValidKey,
                                  selectedTabId,
                                );
                                const next = await adapter.readIndexedDbRecords(activeDb, activeStore, selectedTabId);
                                setRecords(next);
                                setSelectedRecordIdx(0);
                                onNotify('Record deleted.');
                              }}
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        </div>
                        <pre class="copi-pre">{JSON.stringify(activeRecord.value, null, 2)}</pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div class="copi-empty">Select an IndexedDB object store on the left.</div>
            )}
          </div>
        </div>
      )}

      {subTab === 'cache' && (
        <div class="copi-split">
          <div class="copi-list-pane">
            {cachesList.length === 0 ? (
              <div class="copi-empty">No Cache Storage buckets found.</div>
            ) : (
              cachesList.map((bucket) => (
                <div
                  key={bucket.name}
                  class={`copi-row ${activeCacheBucket?.name === bucket.name ? 'selected' : ''}`}
                  onClick={() => setActiveCache(bucket.name)}
                >
                  <div class="copi-row-top">
                    <span class="copi-row-name">{bucket.name}</span>
                    <span class="copi-badge sky" style={{ marginLeft: 'auto' }}>{bucket.entries.length}</span>
                  </div>
                </div>
              ))
            )}
          </div>
          <div class="copi-detail-pane">
            {activeCacheBucket ? (
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
                  <b style={{ fontFamily: 'var(--md-mono)' }}>{activeCacheBucket.name}</b>
                  <button
                    type="button"
                    class="copi-btn sm"
                    style={{ marginLeft: 'auto' }}
                    disabled={activeCacheBucket.entries.length === 0}
                    onClick={() => onCopy(activeCacheBucket.entries.map((e) => e.url).join('\n'), `Copied ${activeCacheBucket.entries.length} cache URL(s)`)}
                  >
                    <CopyIcon /> URLs
                  </button>
                  <button
                    type="button"
                    class="copi-btn sm"
                    disabled={activeCacheBucket.entries.length === 0}
                    onClick={() => {
                      downloadTextFile(
                        `copi-cache-${activeCacheBucket.name}.json`,
                        JSON.stringify(activeCacheBucket, null, 2),
                        'application/json',
                      );
                      onNotify(`Exported cache bucket "${activeCacheBucket.name}".`);
                    }}
                  >
                    .json
                  </button>
                  <button
                    type="button"
                    class="copi-btn danger sm"
                    onClick={async () => {
                      await adapter.deleteCacheBucket(activeCacheBucket.name, selectedTabId);
                      await loadIdbAndCache();
                      onNotify(`Deleted cache "${activeCacheBucket.name}".`);
                    }}
                  >
                    <TrashIcon /> Delete Bucket
                  </button>
                </div>
                {activeCacheBucket.entries.map((entry) => (
                  <div key={entry.url} class="copi-card" style={{ padding: '10px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span class="copi-badge green">{entry.status}</span>
                      <span class="copi-badge muted">{entry.method}</span>
                      <span style={{ fontSize: '11px', color: 'var(--md-on-surface-muted)' }}>{entry.contentType}</span>
                      <button
                        type="button"
                        class="copi-btn danger sm"
                        style={{ marginLeft: 'auto' }}
                        aria-label="Delete cache entry"
                        onClick={async () => {
                          await adapter.deleteCacheEntry(activeCacheBucket.name, entry.url, selectedTabId);
                          await loadIdbAndCache();
                          onNotify('Cache entry removed.');
                        }}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                    <div style={{ fontFamily: 'var(--md-mono)', fontSize: '11.5px', marginTop: '4px', overflowWrap: 'anywhere' }}>
                      {entry.url}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div class="copi-empty">Select a Cache API bucket.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
