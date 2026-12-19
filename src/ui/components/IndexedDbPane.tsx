import type { JSX } from 'preact';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import type { I18nDict } from '../../core/i18n';
import { downloadTextFile } from '../../core/page-utils';
import type { IndexedDbInfo, IndexedDbRecord } from '../../types';
import { CopyIcon, PlusIcon, TrashIcon } from '../icons';
import { DetailBar, type DetailPaneMode } from './DetailBar';
import { M3ActionMenu } from './M3Menu';

interface IndexedDbPaneProps {
  adapter: CopiAdapter;
  dict: I18nDict;
  dbs: IndexedDbInfo[];
  selectedTabId: number | undefined;
  detailMode: DetailPaneMode;
  onDetailModeChange: (next: DetailPaneMode) => void;
  onReload: () => Promise<void>;
  onNotify: (msg: string, undo?: { label: string; run: () => Promise<void> }) => void;
  onCopy: (text: string, label?: string) => void;
}

export function IndexedDbPane({
  adapter, dict, dbs, selectedTabId, detailMode, onDetailModeChange, onReload, onNotify, onCopy,
}: IndexedDbPaneProps): JSX.Element {
  const idbImportRef = useRef<HTMLInputElement | null>(null);
  const [activeDb, setActiveDb] = useState<string | null>(null);
  const [activeStore, setActiveStore] = useState<string | null>(null);
  const [records, setRecords] = useState<IndexedDbRecord[]>([]);
  const [selectedRecordIdx, setSelectedRecordIdx] = useState<number>(0);
  const [idbSearch, setIdbSearch] = useState('');
  const [idbEditor, setIdbEditor] = useState<{ text: string; rawKey?: IDBValidKey } | null>(null);

  useEffect(() => {
    if (dbs.length > 0 && !activeDb) {
      const firstDb = dbs[0];
      setActiveDb(firstDb.name);
      if (firstDb.stores.length > 0) setActiveStore(firstDb.stores[0].name);
    }
  }, [dbs, activeDb]);

  useEffect(() => {
    if (activeDb && activeStore) {
      adapter
        .readIndexedDbRecords(activeDb, activeStore, selectedTabId)
        .then((recs) => { setRecords(recs); setSelectedRecordIdx(0); setIdbEditor(null); })
        .catch(() => setRecords([]));
    }
  }, [activeDb, activeStore, selectedTabId]);

  const filteredRecords = useMemo(() => {
    const q = idbSearch.trim().toLowerCase();
    if (!q) return records;
    return records.filter((r) => r.key.toLowerCase().includes(q) || JSON.stringify(r.value).toLowerCase().includes(q));
  }, [records, idbSearch]);

  const activeRecord = filteredRecords[selectedRecordIdx] ?? filteredRecords[0] ?? null;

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
      if (activeStore) setRecords(await adapter.readIndexedDbRecords(activeDb, activeStore, selectedTabId));
      await onReload();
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
      setRecords(await adapter.readIndexedDbRecords(activeDb, activeStore, selectedTabId));
      onNotify('IndexedDB record saved.');
    } catch (err) {
      onNotify(`Invalid JSON / save failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleExportFullDb = async () => {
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
  };

  return (
    <div class={`copi-split detail-${detailMode}`}>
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
                    await onReload();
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
                  onClick={() => { setActiveDb(db.name); setActiveStore(s.name); if (detailMode === 'min') onDetailModeChange('open'); }}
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
        <DetailBar label={activeDb && activeStore ? `${activeDb} / ${activeStore}` : 'IndexedDB Inspector'} mode={detailMode} onModeChange={onDetailModeChange} />
        <div class="copi-detail-content">
          {activeDb && activeStore ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
                <input class="copi-input copi-search" placeholder="Filter records..." value={idbSearch} onInput={(e) => setIdbSearch((e.target as HTMLInputElement).value)} style={{ height: '30px', padding: '4px 12px', minWidth: '120px' }} />
                <M3ActionMenu
                  label="Export"
                  ariaLabel="IndexedDB export and import menu"
                  items={[
                    { id: 'copy', label: 'Copy store JSON', onSelect: () => onCopy(JSON.stringify(filteredRecords.map((r) => r.value), null, 2), 'Store JSON copied') },
                    {
                      id: 'dl-store',
                      label: 'Download store JSON',
                      hint: '.json',
                      onSelect: () => {
                        downloadTextFile(`copi-idb-${activeDb}-${activeStore}.json`, JSON.stringify(filteredRecords.map((r) => ({ key: r.key, value: r.value })), null, 2), 'application/json');
                        onNotify(`Downloaded ${filteredRecords.length} record(s).`);
                      },
                    },
                    { id: 'dl-db', label: 'Export full DB', hint: '.json', onSelect: handleExportFullDb },
                    { id: 'import', label: 'Import JSON file', onSelect: () => idbImportRef.current?.click() },
                  ]}
                />
                <input ref={idbImportRef} type="file" accept=".json" style={{ display: 'none' }} onChange={handleImportIdbFile} />
                <button type="button" class="copi-btn primary sm" onClick={() => setIdbEditor({ text: '{\n  \n}' })}><PlusIcon size={13} /> Put</button>
              </div>

              {idbEditor !== null && (
                <div class="copi-card">
                  <div class="copi-card-title">
                    <span>Edit / Put IndexedDB Record (JSON){idbEditor.rawKey !== undefined ? ` · key: ${String(idbEditor.rawKey)}` : ''}</span>
                    <button type="button" class="copi-btn sm" onClick={() => setIdbEditor(null)}>{dict.cancel}</button>
                  </div>
                  <textarea class="copi-textarea" style={{ minHeight: '130px' }} value={idbEditor.text} onInput={(e) => setIdbEditor({ ...idbEditor, text: (e.target as HTMLTextAreaElement).value })} />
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
                      <button key={`${r.key}-${i}`} type="button" class={`copi-btn sm ${activeRecord?.key === r.key ? 'primary' : ''}`} onClick={() => { setSelectedRecordIdx(i); setIdbEditor(null); }}>
                        key: {r.key}
                      </button>
                    ))}
                  </div>
                  {activeRecord && (
                    <div class="copi-card">
                      <div class="copi-card-title">
                        <span>Record key: {activeRecord.key}</span>
                        <div style={{ display: 'flex', gap: '5px' }}>
                          <button type="button" class="copi-btn sm" onClick={() => setIdbEditor({ text: JSON.stringify(activeRecord.value, null, 2), rawKey: activeRecord.rawKey as IDBValidKey })}>{dict.edit}</button>
                          <button type="button" class="copi-btn sm" onClick={() => onCopy(JSON.stringify(activeRecord.value, null, 2), 'Record JSON copied')}><CopyIcon /></button>
                          <button
                            type="button"
                            class="copi-btn danger sm"
                            aria-label={dict.delete}
                            onClick={async () => {
                              await adapter.deleteIndexedDbRecord(activeDb, activeStore, activeRecord.rawKey as IDBValidKey, selectedTabId);
                              setRecords(await adapter.readIndexedDbRecords(activeDb, activeStore, selectedTabId));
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
    </div>
  );
}
