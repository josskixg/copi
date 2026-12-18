import type { JSX } from 'preact';
import { useEffect, useMemo, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import type {
  CacheBucketInfo,
  FreezeRule,
  IndexedDbInfo,
  IndexedDbRecord,
  StorageEntry,
  TabTarget,
} from '../../types';
import { LockIcon, PlusIcon, RefreshIcon, TrashIcon } from '../icons';
import { ValueInspector } from './ValueInspector';

interface StorageTabProps {
  adapter: CopiAdapter;
  localEntries: StorageEntry[];
  sessionEntries: StorageEntry[];
  tabs: TabTarget[];
  selectedTabId: number | undefined;
  onSelectTab: (tabId: number) => void;
  freezeRules: FreezeRule[];
  searchQuery: string;
  onRefresh: () => Promise<void>;
  onToggleStorageFreeze: (target: 'localStorage' | 'sessionStorage', entry: StorageEntry) => Promise<void>;
  onNotify: (msg: string) => void;
  onCopy: (text: string, label?: string) => void;
}

type StorageSubTab = 'localStorage' | 'sessionStorage' | 'indexedDB' | 'cache';

export function StorageTab({
  adapter,
  localEntries,
  sessionEntries,
  tabs,
  selectedTabId,
  onSelectTab,
  freezeRules,
  searchQuery,
  onRefresh,
  onToggleStorageFreeze,
  onNotify,
  onCopy,
}: StorageTabProps): JSX.Element {
  const [subTab, setSubTab] = useState<StorageSubTab>('localStorage');
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ key: string; value: string; isNew: boolean } | null>(null);

  // IndexedDB state
  const [dbs, setDbs] = useState<IndexedDbInfo[]>([]);
  const [activeDb, setActiveDb] = useState<string | null>(null);
  const [activeStore, setActiveStore] = useState<string | null>(null);
  const [records, setRecords] = useState<IndexedDbRecord[]>([]);
  const [selectedRecordIdx, setSelectedRecordIdx] = useState<number>(0);
  const [idbNewJson, setIdbNewJson] = useState<string>('');
  const [showIdbAdd, setShowIdbAdd] = useState(false);

  // Cache API state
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
        if (firstDb.stores.length > 0) {
          setActiveStore(firstDb.stores[0].name);
        }
      }
      if (cacheList.length > 0 && !activeCache) {
        setActiveCache(cacheList[0].name);
      }
    } catch {
      // Ignore if tab cannot be reached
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
        })
        .catch(() => setRecords([]));
    }
  }, [subTab, activeDb, activeStore, selectedTabId]);

  const kvList = subTab === 'localStorage' ? localEntries : sessionEntries;

  const filteredKv = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return kvList;
    return kvList.filter((e) => e.key.toLowerCase().includes(q) || e.value.toLowerCase().includes(q));
  }, [kvList, searchQuery]);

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
      onNotify('Key wajib diisi.');
      return;
    }
    const area = subTab === 'sessionStorage' ? 'sessionStorage' : 'localStorage';
    try {
      await adapter.setStorageItem(area, editing.key.trim(), editing.value, selectedTabId);
      setEditing(null);
      await onRefresh();
      onNotify(`${area}["${editing.key.trim()}"] disimpan.`);
    } catch (err) {
      onNotify(`Gagal simpan: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleDeleteKv = async (key: string) => {
    const area = subTab === 'sessionStorage' ? 'sessionStorage' : 'localStorage';
    await adapter.removeStorageItem(area, key, selectedTabId);
    await onRefresh();
    onNotify(`"${key}" dihapus dari ${area}.`);
  };

  const handleClearKv = async () => {
    const area = subTab === 'sessionStorage' ? 'sessionStorage' : 'localStorage';
    if (!confirm(`Kosongkan semua key di ${area}?`)) return;
    await adapter.clearStorage(area, selectedTabId);
    await onRefresh();
    onNotify(`${area} dikosongkan.`);
  };

  const handleAddIdbRecord = async () => {
    if (!activeDb || !activeStore) return;
    try {
      const parsed = JSON.parse(idbNewJson);
      await adapter.putIndexedDbRecord(activeDb, activeStore, parsed, undefined, selectedTabId);
      setShowIdbAdd(false);
      setIdbNewJson('');
      const recs = await adapter.readIndexedDbRecords(activeDb, activeStore, selectedTabId);
      setRecords(recs);
      onNotify('Record IndexedDB disimpan.');
    } catch (err) {
      onNotify(`JSON tidak valid / gagal simpan: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const activeCacheBucket = cachesList.find((c) => c.name === activeCache) ?? cachesList[0] ?? null;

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
            IndexedDB ({dbs.length})
          </button>
          <button
            type="button"
            class={`copi-subtab ${subTab === 'cache' ? 'active' : ''}`}
            onClick={() => setSubTab('cache')}
          >
            Cache API ({cachesList.length})
          </button>
        </div>

        {adapter.capabilities.canCrossTabStorage && tabs.length > 0 && (
          <select
            class="copi-select"
            value={selectedTabId ?? tabs[0].id}
            onChange={(e) => onSelectTab(Number((e.target as HTMLSelectElement).value))}
            title="Pilih tab browser target untuk inspeksi storage"
            style={{ maxWidth: '220px' }}
          >
            {tabs.map((t) => (
              <option key={t.id} value={t.id}>
                {t.active ? '★ ' : ''}{t.origin} — {t.title.slice(0, 24)}
              </option>
            ))}
          </select>
        )}

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px' }}>
          {(subTab === 'localStorage' || subTab === 'sessionStorage') && (
            <>
              <button
                type="button"
                class="copi-btn primary sm"
                onClick={() => setEditing({ key: '', value: '', isNew: true })}
              >
                <PlusIcon /> Add
              </button>
              <button type="button" class="copi-btn danger sm" onClick={handleClearKv}>
                <TrashIcon /> Clear
              </button>
            </>
          )}
          <button
            type="button"
            class="copi-btn sm"
            onClick={() => {
              onRefresh();
              if (subTab === 'indexedDB' || subTab === 'cache') loadIdbAndCache();
            }}
          >
            <RefreshIcon />
          </button>
        </div>
      </div>

      {(subTab === 'localStorage' || subTab === 'sessionStorage') && (
        <div class="copi-split">
          <div class="copi-list-pane">
            {filteredKv.length === 0 ? (
              <div class="copi-empty">Tidak ada item di {subTab}.</div>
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
                      <span style={{ marginLeft: 'auto', fontSize: '10px', color: 'var(--text-2)' }}>
                        {entry.size} B
                      </span>
                    </div>
                    <div class="copi-row-val">{entry.value || '(empty)'}</div>
                    {frozen && (
                      <div class="copi-row-badges">
                        <span class="copi-badge sky">Frozen</span>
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
                  <span>{editing.isNew ? `Tambah ${subTab}` : `Edit ${editing.key}`}</span>
                  <button type="button" class="copi-btn sm" onClick={() => setEditing(null)}>Batal</button>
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
                    <span class="copi-label">Value</span>
                    <textarea
                      class="copi-textarea"
                      style={{ minHeight: '140px' }}
                      value={editing.value}
                      onInput={(e) => setEditing({ ...editing, value: (e.target as HTMLTextAreaElement).value })}
                    />
                  </label>
                </div>
                <div style={{ marginTop: '8px' }}>
                  <button type="button" class="copi-btn primary" onClick={handleSaveKv}>Simpan</button>
                </div>
              </div>
            ) : selectedEntry ? (
              <div>
                <div class="copi-card">
                  <div class="copi-card-title">
                    <span style={{ color: 'var(--accent)', textTransform: 'none', fontSize: '13px', fontFamily: 'var(--mono)' }}>
                      {selectedEntry.key}
                    </span>
                    <div style={{ display: 'flex', gap: '5px' }}>
                      <button
                        type="button"
                        class={`copi-btn sm ${isKeyFrozen(subTab, selectedEntry.key) ? 'primary' : ''}`}
                        onClick={() => onToggleStorageFreeze(subTab, selectedEntry)}
                      >
                        <LockIcon locked={isKeyFrozen(subTab, selectedEntry.key)} />
                        {isKeyFrozen(subTab, selectedEntry.key) ? 'Frozen' : 'Freeze'}
                      </button>
                      <button
                        type="button"
                        class="copi-btn sm"
                        onClick={() => setEditing({ key: selectedEntry.key, value: selectedEntry.value, isNew: false })}
                      >
                        Edit
                      </button>
                      <button type="button" class="copi-btn danger sm" onClick={() => handleDeleteKv(selectedEntry.key)}>
                        <TrashIcon />
                      </button>
                    </div>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-2)' }}>
                    Area: {subTab} · Size: {selectedEntry.size} chars
                  </div>
                </div>
                <ValueInspector value={selectedEntry.value} onCopy={onCopy} />
              </div>
            ) : (
              <div class="copi-empty">Pilih key untuk inspeksi &amp; Auto-Decode.</div>
            )}
          </div>
        </div>
      )}

      {subTab === 'indexedDB' && (
        <div class="copi-split">
          <div class="copi-list-pane">
            {dbs.length === 0 ? (
              <div class="copi-empty">Tidak ada database IndexedDB terdeteksi (atau browser tidak mendukung indexedDB.databases()).</div>
            ) : (
              dbs.map((db) => (
                <div key={db.name} class="copi-card" style={{ padding: '8px', marginBottom: '6px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                    <b style={{ fontFamily: 'var(--mono)', fontSize: '12px' }}>{db.name}</b>
                    <span class="copi-badge muted">v{db.version}</span>
                    <button
                      type="button"
                      class="copi-btn danger sm"
                      style={{ marginLeft: 'auto' }}
                      onClick={async () => {
                        if (!confirm(`Hapus database IndexedDB "${db.name}"?`)) return;
                        await adapter.deleteIndexedDbDatabase(db.name, selectedTabId);
                        await loadIdbAndCache();
                        setRecords([]);
                        onNotify(`DB "${db.name}" dihapus.`);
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
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <span style={{ fontFamily: 'var(--mono)', fontWeight: 700, color: 'var(--accent)' }}>
                    {activeDb} / {activeStore}
                  </span>
                  <button
                    type="button"
                    class="copi-btn primary sm"
                    style={{ marginLeft: 'auto' }}
                    onClick={() => setShowIdbAdd(!showIdbAdd)}
                  >
                    <PlusIcon /> Put JSON
                  </button>
                </div>

                {showIdbAdd && (
                  <div class="copi-card">
                    <div class="copi-label" style={{ marginBottom: '4px' }}>JSON Object untuk put()</div>
                    <textarea
                      class="copi-textarea"
                      value={idbNewJson}
                      onInput={(e) => setIdbNewJson((e.target as HTMLTextAreaElement).value)}
                      placeholder='{"id": 1, "name": "pookie"}'
                    />
                    <div style={{ marginTop: '6px', display: 'flex', gap: '6px' }}>
                      <button type="button" class="copi-btn primary sm" onClick={handleAddIdbRecord}>Simpan</button>
                      <button type="button" class="copi-btn sm" onClick={() => setShowIdbAdd(false)}>Tutup</button>
                    </div>
                  </div>
                )}

                {records.length === 0 ? (
                  <div class="copi-empty">Object store kosong.</div>
                ) : (
                  <div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', marginBottom: '8px' }}>
                      {records.map((r, i) => (
                        <button
                          key={`${r.key}-${i}`}
                          type="button"
                          class={`copi-btn sm ${selectedRecordIdx === i ? 'primary' : ''}`}
                          onClick={() => setSelectedRecordIdx(i)}
                        >
                          key: {r.key}
                        </button>
                      ))}
                    </div>
                    {records[selectedRecordIdx] && (
                      <div class="copi-card">
                        <div class="copi-card-title">
                          <span>Record key: {records[selectedRecordIdx].key}</span>
                          <div style={{ display: 'flex', gap: '5px' }}>
                            <button
                              type="button"
                              class="copi-btn sm"
                              onClick={() => onCopy(JSON.stringify(records[selectedRecordIdx].value, null, 2), 'Record JSON copied')}
                            >
                              Copy JSON
                            </button>
                            <button
                              type="button"
                              class="copi-btn danger sm"
                              onClick={async () => {
                                await adapter.deleteIndexedDbRecord(
                                  activeDb,
                                  activeStore,
                                  records[selectedRecordIdx].rawKey as IDBValidKey,
                                  selectedTabId,
                                );
                                const next = await adapter.readIndexedDbRecords(activeDb, activeStore, selectedTabId);
                                setRecords(next);
                                setSelectedRecordIdx(0);
                                onNotify('Record dihapus.');
                              }}
                            >
                              <TrashIcon />
                            </button>
                          </div>
                        </div>
                        <pre class="copi-pre">{JSON.stringify(records[selectedRecordIdx].value, null, 2)}</pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div class="copi-empty">Pilih object store IndexedDB di sebelah kiri.</div>
            )}
          </div>
        </div>
      )}

      {subTab === 'cache' && (
        <div class="copi-split">
          <div class="copi-list-pane">
            {cachesList.length === 0 ? (
              <div class="copi-empty">Tidak ada Cache Storage aktif di origin ini.</div>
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
                <div style={{ display: 'flex', alignItems: 'center', marginBottom: '8px' }}>
                  <b style={{ fontFamily: 'var(--mono)' }}>{activeCacheBucket.name}</b>
                  <button
                    type="button"
                    class="copi-btn danger sm"
                    style={{ marginLeft: 'auto' }}
                    onClick={async () => {
                      await adapter.deleteCacheBucket(activeCacheBucket.name, selectedTabId);
                      await loadIdbAndCache();
                      onNotify(`Cache "${activeCacheBucket.name}" dihapus.`);
                    }}
                  >
                    <TrashIcon /> Hapus Bucket
                  </button>
                </div>
                {activeCacheBucket.entries.map((entry) => (
                  <div key={entry.url} class="copi-card" style={{ padding: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <span class="copi-badge green">{entry.status}</span>
                      <span class="copi-badge muted">{entry.method}</span>
                      <span style={{ fontSize: '11px', color: 'var(--text-2)' }}>{entry.contentType}</span>
                      <button
                        type="button"
                        class="copi-btn danger sm"
                        style={{ marginLeft: 'auto' }}
                        onClick={async () => {
                          await adapter.deleteCacheEntry(activeCacheBucket.name, entry.url, selectedTabId);
                          await loadIdbAndCache();
                          onNotify('Entry cache dihapus.');
                        }}
                      >
                        <TrashIcon />
                      </button>
                    </div>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: '11px', marginTop: '4px', wordBreak: 'break-all' }}>
                      {entry.url}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div class="copi-empty">Pilih bucket Cache API.</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
