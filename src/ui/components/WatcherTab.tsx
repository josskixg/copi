import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { sharedWatcher } from '../../core/watcher';
import type { I18nDict } from '../../core/i18n';
import { downloadTextFile } from '../../core/page-utils';
import type { FreezeRule, WatcherEvent, WatchTargetType } from '../../types';
import { DotIcon, LockIcon, TrashIcon } from '../icons';
import { DetailBar, type DetailPaneMode, initialDetailMode } from './DetailBar';
import { M3ActionMenu } from './M3Menu';

interface WatcherTabProps {
  dict: I18nDict;
  events: WatcherEvent[];
  rules: FreezeRule[];
  canHookPage: boolean;
  onRemoveRule: (id: string) => Promise<void>;
  onToggleRule: (id: string) => Promise<void>;
  onFreezeFromEvent: (event: WatcherEvent) => Promise<void>;
  onNotify: (msg: string) => void;
  onCopy: (text: string, label?: string) => void;
}

type WatcherFilter = 'all' | WatchTargetType | 'blocked';

export function WatcherTab({
  dict,
  events,
  rules,
  canHookPage,
  onRemoveRule,
  onToggleRule,
  onFreezeFromEvent,
  onNotify,
  onCopy,
}: WatcherTabProps): JSX.Element {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [filter, setFilter] = useState<WatcherFilter>('all');
  const [detailMode, setDetailMode] = useState<DetailPaneMode>(() => initialDetailMode());
  const paused = sharedWatcher.isPaused();
  const installed = sharedWatcher.isInstalled();

  const filtered = useMemo(() => {
    return events.filter((e) => {
      if (filter === 'all') return true;
      if (filter === 'blocked') return e.action === 'blocked';
      return e.target === filter;
    });
  }, [events, filter]);

  const selected = filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  const isEventFrozen = (ev: WatcherEvent) =>
    rules.some((r) => r.enabled && r.target === ev.target && r.key === ev.key);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        {canHookPage ? (
          <button
            type="button"
            class={`copi-btn sm ${installed && !paused ? 'primary' : ''}`}
            onClick={() => {
              if (!installed) {
                sharedWatcher.install();
                onNotify('Live Watcher enabled.');
              } else {
                sharedWatcher.setPaused(!paused);
                onNotify(paused ? 'Live Watcher resumed.' : 'Live Watcher paused.');
              }
            }}
          >
            {!installed ? dict.enableWatcher : paused ? 'Resume' : <><DotIcon /> Recording</>}
          </button>
        ) : (
          <span class="copi-badge green"><DotIcon /> Live HttpOnly Stream</span>
        )}

        <div class="copi-subtabs">
          {(['all', 'cookie', 'localStorage', 'sessionStorage', 'blocked'] as WatcherFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              class={`copi-subtab ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}
            >
              {f === 'all' ? 'All' : f === 'blocked' ? 'Blocked' : f}
            </button>
          ))}
        </div>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px', alignItems: 'center' }}>
          <span class="copi-badge sky">{rules.filter((r) => r.enabled).length} Frozen</span>
          <M3ActionMenu
            label={dict.exportBtn}
            ariaLabel="Watcher export menu"
            disabled={events.length === 0}
            items={[
              { id: 'copy', label: 'Copy JSON log', onSelect: () => onCopy(sharedWatcher.exportEventsJson(), 'Watcher log JSON copied') },
              {
                id: 'download',
                label: 'Download JSON log',
                hint: '.json',
                onSelect: () => {
                  downloadTextFile(`copi-watcher-${Date.now()}.json`, sharedWatcher.exportEventsJson(), 'application/json');
                  onNotify(`Downloaded ${events.length} watcher event(s).`);
                },
              },
            ]}
          />
          <button
            type="button"
            class="copi-btn danger sm"
            onClick={() => sharedWatcher.clearEvents()}
            disabled={events.length === 0}
          >
            <TrashIcon size={13} /> {dict.clear} ({events.length})
          </button>
        </div>
      </div>

      <div class={`copi-split detail-${detailMode}`}>
        <div class="copi-list-pane">
          {rules.length > 0 && (
            <div class="copi-card" style={{ padding: '10px' }}>
              <div class="copi-card-title">
                <span>Freeze / Lock Rules ({rules.length})</span>
              </div>
              {rules.map((r) => (
                <div
                  key={r.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '5px 0',
                    borderBottom: '1px solid var(--md-outline-variant)',
                  }}
                >
                  <button
                    type="button"
                    class={`copi-btn sm ${r.enabled ? 'primary' : ''}`}
                    aria-label={r.enabled ? 'Disable freeze' : 'Enable freeze'}
                    onClick={() => onToggleRule(r.id)}
                  >
                    <LockIcon locked={r.enabled} />
                  </button>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontFamily: 'var(--md-mono)', fontSize: '12px', fontWeight: 600 }}>
                      {r.key}
                    </div>
                    <div style={{ fontSize: '11px', color: 'var(--md-on-surface-muted)' }}>
                      {r.target}{r.domain ? ` · ${r.domain}` : ''}
                    </div>
                  </div>
                  <button type="button" class="copi-btn danger sm" aria-label="Remove freeze rule" onClick={() => onRemoveRule(r.id)}>
                    <TrashIcon />
                  </button>
                </div>
              ))}
            </div>
          )}

          {filtered.length === 0 ? (
            <div class="copi-empty">
              {dict.watcherEmpty}
            </div>
          ) : (
            filtered.map((ev) => (
              <div
                key={ev.id}
                class={`copi-row ${selected?.id === ev.id ? 'selected' : ''}`}
                onClick={() => {
                  setSelectedId(ev.id);
                  if (detailMode === 'min') setDetailMode('open');
                }}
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
                  <span style={{ marginLeft: 'auto', fontSize: '10.5px', color: 'var(--md-on-surface-muted)', fontVariantNumeric: 'tabular-nums' }}>
                    {new Date(ev.timestamp).toLocaleTimeString()}
                  </span>
                </div>
                <div class="copi-row-val">{ev.caller}</div>
              </div>
            ))
          )}
        </div>

        <div class="copi-detail-pane">
          <DetailBar
            label={selected ? `${selected.target}: ${selected.key}` : 'Detail'}
            mode={detailMode}
            onModeChange={setDetailMode}
            onQuickCopy={selected ? () => onCopy(selected.after ?? selected.before ?? '', `Copied "${selected.key}"`) : undefined}
          />
          <div class="copi-detail-content">
          {selected ? (
            <div>
              <div class="copi-card">
                <div class="copi-card-title">
                  <span>Mutation Diff · {selected.target}{selected.source === 'extension' ? ' (Extension)' : ''}</span>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <button
                      type="button"
                      class={`copi-btn sm ${isEventFrozen(selected) ? 'primary' : ''}`}
                      onClick={() => onFreezeFromEvent(selected)}
                    >
                      <LockIcon locked={isEventFrozen(selected)} />
                      {isEventFrozen(selected) ? dict.frozen : dict.freeze}
                    </button>
                    <span class="copi-badge muted">{new Date(selected.timestamp).toLocaleTimeString()}</span>
                  </div>
                </div>
                <div style={{ fontFamily: 'var(--md-mono)', fontWeight: 600, marginBottom: '8px', color: 'var(--md-primary)' }}>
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
                  <span>Caller Trace</span>
                </div>
                <pre class="copi-pre">{selected.stack}</pre>
              </div>
            </div>
          ) : (
            <div class="copi-empty">{dict.watcherSelect}</div>
          )}
          </div>
        </div>
      </div>
    </div>
  );
}
