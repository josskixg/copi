import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { buildCurlFromNetwork, buildFetchFromNetwork, sharedNetworkHook } from '../../core/network';
import type { NetworkEntry } from '../../types';
import { CopyIcon, RefreshIcon } from '../icons';
import { ValueInspector } from './ValueInspector';

interface NetworkTabProps {
  entries: NetworkEntry[];
  canHookPage: boolean;
  searchQuery: string;
  onNotify: (msg: string) => void;
  onCopy: (text: string, label?: string) => void;
}

export function NetworkTab({
  entries,
  canHookPage,
  searchQuery,
  onNotify,
  onCopy,
}: NetworkTabProps): JSX.Element {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);

  const installed = sharedNetworkHook.isInstalled();
  const paused = sharedNetworkHook.isPaused();

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return entries;
    return entries.filter(
      (e) =>
        e.url.toLowerCase().includes(q) ||
        e.method.toLowerCase().includes(q) ||
        String(e.status).includes(q),
    );
  }, [entries, searchQuery]);

  const selected = filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  const handleReplay = async (entry: NetworkEntry) => {
    setReplaying(true);
    try {
      const res = await sharedNetworkHook.replay(entry);
      setSelectedId(res.id);
      onNotify(`Replay selesai: HTTP ${res.status} (${res.durationMs}ms)`);
    } finally {
      setReplaying(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        {canHookPage ? (
          <>
            <button
              type="button"
              class={`copi-btn sm ${installed && !paused ? 'primary' : ''}`}
              onClick={() => {
                if (!installed) {
                  sharedNetworkHook.install();
                  onNotify('Network hook aktif.');
                } else {
                  sharedNetworkHook.setPaused(!paused);
                }
              }}
            >
              {!installed ? 'Aktifkan Network' : paused ? 'Resume' : '● Capturing'}
            </button>
            <button
              type="button"
              class="copi-btn sm"
              disabled={entries.length === 0}
              onClick={() => sharedNetworkHook.clear()}
            >
              Clear ({entries.length})
            </button>
          </>
        ) : (
          <span style={{ fontSize: '11.5px', color: 'var(--text-2)' }}>
            Network interceptor (fetch/XHR) berjalan di mode In-Page Overlay. Klik "Toggle Overlay" di popup untuk menangkap request halaman.
          </span>
        )}
      </div>

      <div class="copi-split">
        <div class="copi-list-pane">
          {filtered.length === 0 ? (
            <div class="copi-empty">Belum ada request fetch/XHR tertangkap.</div>
          ) : (
            filtered.map((e) => (
              <div
                key={e.id}
                class={`copi-row ${selected?.id === e.id ? 'selected' : ''}`}
                onClick={() => setSelectedId(e.id)}
              >
                <div class="copi-row-top">
                  <span class="copi-badge violet">{e.method}</span>
                  <span
                    class={`copi-badge ${
                      e.status >= 200 && e.status < 300
                        ? 'green'
                        : e.status >= 400 || e.status === 0
                          ? 'red'
                          : 'amber'
                    }`}
                  >
                    {e.status || 'ERR'}
                  </span>
                  <span class="copi-badge muted">{e.durationMs}ms</span>
                  <span style={{ marginLeft: 'auto', fontSize: '10px', color: 'var(--text-2)' }}>
                    {e.kind.toUpperCase()}
                  </span>
                </div>
                <div class="copi-row-val" style={{ color: 'var(--text-1)' }}>
                  {e.url}
                </div>
              </div>
            ))
          )}
        </div>

        <div class="copi-detail-pane">
          {selected ? (
            <div>
              <div class="copi-card">
                <div class="copi-card-title">
                  <span>{selected.method} · HTTP {selected.status}</span>
                  <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                    {canHookPage && (
                      <button
                        type="button"
                        class="copi-btn primary sm"
                        disabled={replaying}
                        onClick={() => handleReplay(selected)}
                      >
                        <RefreshIcon /> Replay
                      </button>
                    )}
                    <button
                      type="button"
                      class="copi-btn sm"
                      onClick={() => onCopy(buildCurlFromNetwork(selected), 'cURL copied')}
                    >
                      <CopyIcon /> cURL
                    </button>
                    <button
                      type="button"
                      class="copi-btn sm"
                      onClick={() => onCopy(buildFetchFromNetwork(selected), 'fetch() copied')}
                    >
                      <CopyIcon /> fetch
                    </button>
                  </div>
                </div>
                <div style={{ fontFamily: 'var(--mono)', fontSize: '11.5px', wordBreak: 'break-all' }}>
                  {selected.url}
                </div>
                {selected.error && (
                  <div class="copi-diff-del" style={{ marginTop: '6px' }}>{selected.error}</div>
                )}
              </div>

              {Object.keys(selected.requestHeaders).length > 0 && (
                <div class="copi-card">
                  <div class="copi-card-title"><span>Request Headers</span></div>
                  <pre class="copi-pre">{JSON.stringify(selected.requestHeaders, null, 2)}</pre>
                </div>
              )}

              {selected.requestBody && (
                <div class="copi-card">
                  <div class="copi-card-title"><span>Request Body</span></div>
                  <pre class="copi-pre">{selected.requestBody}</pre>
                </div>
              )}

              {selected.responseBody && (
                <ValueInspector value={selected.responseBody} onCopy={onCopy} />
              )}
            </div>
          ) : (
            <div class="copi-empty">Pilih request untuk lihat headers, body, Copy as cURL, atau Replay.</div>
          )}
        </div>
      </div>
    </div>
  );
}
