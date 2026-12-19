import type { JSX } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { downloadTextFile } from '../../core/page-utils';
import type { CacheBucketInfo } from '../../types';
import { TrashIcon } from '../icons';
import { DetailBar, type DetailPaneMode } from './DetailBar';
import { M3ActionMenu } from './M3Menu';

interface CacheApiPaneProps {
  adapter: CopiAdapter;
  cachesList: CacheBucketInfo[];
  selectedTabId: number | undefined;
  detailMode: DetailPaneMode;
  onDetailModeChange: (next: DetailPaneMode) => void;
  onReload: () => Promise<void>;
  onNotify: (msg: string) => void;
  onCopy: (text: string, label?: string) => void;
}

export function CacheApiPane({
  adapter,
  cachesList,
  selectedTabId,
  detailMode,
  onDetailModeChange,
  onReload,
  onNotify,
  onCopy,
}: CacheApiPaneProps): JSX.Element {
  const [activeCache, setActiveCache] = useState<string | null>(null);

  useEffect(() => {
    if (cachesList.length > 0 && !activeCache) {
      setActiveCache(cachesList[0].name);
    }
  }, [cachesList, activeCache]);

  const activeCacheBucket = cachesList.find((c) => c.name === activeCache) ?? cachesList[0] ?? null;

  return (
    <div class={`copi-split detail-${detailMode}`}>
      <div class="copi-list-pane">
        {cachesList.length === 0 ? (
          <div class="copi-empty">No Cache Storage buckets found.</div>
        ) : (
          cachesList.map((bucket) => (
            <div
              key={bucket.name}
              class={`copi-row ${activeCacheBucket?.name === bucket.name ? 'selected' : ''}`}
              onClick={() => {
                setActiveCache(bucket.name);
                if (detailMode === 'min') onDetailModeChange('open');
              }}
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
        <DetailBar
          label={activeCacheBucket ? activeCacheBucket.name : 'Cache API Inspector'}
          mode={detailMode}
          onModeChange={onDetailModeChange}
        />
        <div class="copi-detail-content">
          {activeCacheBucket ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' }}>
                <b style={{ fontFamily: 'var(--md-mono)' }}>{activeCacheBucket.name}</b>
                <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px' }}>
                  <M3ActionMenu
                    label="Export"
                    ariaLabel="Cache bucket export menu"
                    disabled={activeCacheBucket.entries.length === 0}
                    items={[
                      { id: 'urls', label: 'Copy all URLs', onSelect: () => onCopy(activeCacheBucket.entries.map((e) => e.url).join('\n'), `Copied ${activeCacheBucket.entries.length} cache URL(s)`) },
                      {
                        id: 'json',
                        label: 'Download bucket JSON',
                        hint: '.json',
                        onSelect: () => {
                          downloadTextFile(`copi-cache-${activeCacheBucket.name}.json`, JSON.stringify(activeCacheBucket, null, 2), 'application/json');
                          onNotify(`Exported cache bucket "${activeCacheBucket.name}".`);
                        },
                      },
                    ]}
                  />
                  <button
                    type="button"
                    class="copi-btn danger sm"
                    onClick={async () => {
                      await adapter.deleteCacheBucket(activeCacheBucket.name, selectedTabId);
                      await onReload();
                      onNotify(`Deleted cache "${activeCacheBucket.name}".`);
                    }}
                  >
                    <TrashIcon size={13} /> Delete Bucket
                  </button>
                </div>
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
                        await onReload();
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
    </div>
  );
}
