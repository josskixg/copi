import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { sharedWatcher } from '../../core/watcher';
import type { FreezeRule, WatcherEvent } from '../../types';
import { LockIcon, TrashIcon } from '../icons';

interface WatcherTabProps {
  events: WatcherEvent[];
  rules: FreezeRule[];
  canHookPage: boolean;
  onRemoveRule: (id: string) => Promise<void>;
  onToggleRule: (id: string) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function WatcherTab({
  events,
  rules,
  canHookPage,
  onRemoveRule,
  onToggleRule,
  onNotify,
}: WatcherTabProps): JSX.Element {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const paused = sharedWatcher.isPaused();
  const installed = sharedWatcher.isInstalled();

  const selected = events.find((e) => e.id === selectedId) ?? events[0] ?? null;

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
                  sharedWatcher.install();
                  onNotify('Live Watcher aktif.');
                } else {
                  sharedWatcher.setPaused(!paused);
                  onNotify(paused ? 'Live Watcher dilanjutkan.' : 'Live Watcher dijeda.');
                }
              }}
            >
              {!installed ? 'Aktifkan Watcher' : paused ? 'Resume' : '● Recording'}
            </button>
            <button
              type="button"
              class="copi-btn sm"
              onClick={() => sharedWatcher.clearEvents()}
              disabled={events.length === 0}
            >
              Clear Log ({events.length})
            </button>
          </>
        ) : (
          <span style={{ fontSize: '11.5px', color: 'var(--text-2)' }}>
            Live JS stack-trace aktif saat Copi berjalan sebagai In-Page Overlay. Aturan Freeze di bawah tetap dipaksa oleh Extension background!
          </span>
        )}
        <span class="copi-badge sky" style={{ marginLeft: 'auto' }}>
          {rules.filter((r) => r.enabled).length} Freeze Active
        </span>
      </div>

      <div class="copi-split">
        <div class="copi-list-pane">
          {rules.length > 0 && (
            <div class="copi-card" style={{ padding: '8px' }}>
              <div class="copi-card-title">
                <span>Freeze / Lock Rules ({rules.length})</span>
              </div>
              {rules.map((r) => (
                <div
                  key={r.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 0',
                    borderBottom: '1px solid var(--border)',
                  }}
                >
                  <button
                    type="button"
                    class={`copi-btn sm ${r.enabled ? 'primary' : ''}`}
                    onClick={() => onToggleRule(r.id)}
                  >
                    <LockIcon locked={r.enabled} />
                  </button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: 'var(--mono)', fontSize: '11.5px', fontWeight: 700 }}>
                      {r.key}
                    </div>
                    <div style={{ fontSize: '10.5px', color: 'var(--text-2)' }}>
                      {r.target}{r.domain ? ` · ${r.domain}` : ''}
                    </div>
                  </div>
                  <button type="button" class="copi-btn danger sm" onClick={() => onRemoveRule(r.id)}>
                    <TrashIcon />
                  </button>
                </div>
              ))}
            </div>
          )}

          {events.length === 0 ? (
            <div class="copi-empty">
              Belum ada mutasi cookie atau storage tercatat. Coba klik tombol di web atau uji Freeze!
            </div>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                class={`copi-row ${selected?.id === ev.id ? 'selected' : ''}`}
                onClick={() => setSelectedId(ev.id)}
              >
                <div class="copi-row-top">
                  <span
                    class={`copi-badge ${
                      ev.action === 'blocked'
                        ? 'sky'
                        : ev.action === 'remove' || ev.action === 'clear'
                          ? 'red'
                          : 'green'
                    }`}
                  >
                    {ev.action.toUpperCase()}
                  </span>
                  <span class="copi-badge muted">{ev.target}</span>
                  <span class="copi-row-name">{ev.key}</span>
                  <span style={{ marginLeft: 'auto', fontSize: '10px', color: 'var(--text-2)' }}>
                    {new Date(ev.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div class="copi-row-val">{ev.caller}</div>
              </div>
            ))
          )}
        </div>

        <div class="copi-detail-pane">
          {selected ? (
            <div>
              <div class="copi-card">
                <div class="copi-card-title">
                  <span>Mutation Diff · {selected.target}</span>
                  <span class="copi-badge muted">{new Date(selected.timestamp).toLocaleTimeString()}</span>
                </div>
                <div style={{ fontFamily: 'var(--mono)', fontWeight: 700, marginBottom: '8px', color: 'var(--accent)' }}>
                  {selected.key}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                  <div>
                    <div class="copi-label" style={{ marginBottom: '2px' }}>Before</div>
                    <div class="copi-diff-del">{selected.before ?? '(absent)'}</div>
                  </div>
                  <div>
                    <div class="copi-label" style={{ marginBottom: '2px' }}>
                      {selected.action === 'blocked' ? 'Attempted (Blocked by Freeze)' : 'After'}
                    </div>
                    <div class="copi-diff-add">{selected.after ?? '(deleted)'}</div>
                  </div>
                </div>
              </div>

              <div class="copi-card">
                <div class="copi-card-title">
                  <span>JS Caller Stack Trace</span>
                </div>
                <pre class="copi-pre">{selected.stack}</pre>
              </div>
            </div>
          ) : (
            <div class="copi-empty">Pilih event mutasi untuk melihat diff &amp; lokasi baris JS pemanggilnya.</div>
          )}
        </div>
      </div>
    </div>
  );
}
