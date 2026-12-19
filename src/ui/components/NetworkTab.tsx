import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { parseCurlCommand } from '../../core/formats';
import type { I18nDict } from '../../core/i18n';
import { buildCurlFromNetwork, buildFetchFromNetwork, buildHarLog, buildPythonFromNetwork, sharedNetworkHook } from '../../core/network';
import { downloadTextFile } from '../../core/page-utils';
import type { MockRule, NetworkEntry, WebSocketFrame } from '../../types';
import { CopyIcon, DotIcon, RefreshIcon, TrashIcon } from '../icons';
import { DetailBar, type DetailPaneMode, initialDetailMode } from './DetailBar';
import { M3ActionMenu, M3Select } from './M3Menu';
import { NetworkMocksPane } from './NetworkMocksPane';
import { ValueInspector } from './ValueInspector';
import { WebRequestPane } from './WebRequestPane';

interface NetworkTabProps {
  adapter: CopiAdapter;
  selectedTabId?: number;
  dict: I18nDict;
  entries: NetworkEntry[];
  wsFrames: WebSocketFrame[];
  mockRules: MockRule[];
  canHookPage: boolean;
  currentUrl?: string;
  searchQuery: string;
  onRefreshCookies?: () => Promise<void>;
  onMockRulesChange?: (rules: MockRule[]) => void;
  onNotify: (msg: string) => void;
  onCopy: (text: string, label?: string) => void;
}

type NetSubTab = 'http' | 'raw' | 'ws' | 'mocks';
type NetFilter = 'all' | 'GET' | 'POST' | 'err' | 'slow' | 'fetch' | 'xhr' | 'beacon' | 'opaque';

function statusBadgeMeta(e: NetworkEntry): { cls: string; text: string } {
  if (e.aborted) return { cls: 'amber', text: 'ABORT' };
  if (e.opaque) return { cls: 'muted', text: 'OPAQUE' };
  if (e.kind === 'beacon') return { cls: e.status >= 200 ? 'violet' : 'red', text: e.status >= 200 ? 'SENT' : 'DROP' };
  if (e.status >= 200 && e.status < 300) return { cls: 'green', text: String(e.status) };
  if (e.status >= 300 && e.status < 400) return { cls: 'sky', text: String(e.status) };
  if (e.status >= 400 || e.status === 0) return { cls: 'red', text: e.status ? String(e.status) : 'ERR' };
  return { cls: 'amber', text: String(e.status) };
}

export function NetworkTab({
  adapter, selectedTabId, dict, entries, wsFrames, mockRules, canHookPage, currentUrl, searchQuery,
  onRefreshCookies, onMockRulesChange, onNotify, onCopy,
}: NetworkTabProps): JSX.Element {
  const [subTab, setSubTab] = useState<NetSubTab>(() => (!canHookPage && adapter.getWebRequests ? 'raw' : 'http'));
  const [filter, setFilter] = useState<NetFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);
  const [detailMode, setDetailMode] = useState<DetailPaneMode>(() => initialDetailMode());
  const [editReq, setEditReq] = useState<{ method: string; url: string; headersJson: string; body: string } | null>(null);
  const [curlInput, setCurlInput] = useState('');
  const [showCurlBox, setShowCurlBox] = useState(false);

  const installed = sharedNetworkHook.isInstalled();
  const paused = sharedNetworkHook.isPaused();

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter === 'GET' && e.method !== 'GET') return false;
      if (filter === 'POST' && e.method !== 'POST') return false;
      if (filter === 'err' && (e.opaque || (e.status >= 200 && e.status < 400))) return false;
      if (filter === 'slow' && e.durationMs < 500) return false;
      if (filter === 'fetch' && e.kind !== 'fetch') return false;
      if (filter === 'xhr' && e.kind !== 'xhr') return false;
      if (filter === 'beacon' && e.kind !== 'beacon') return false;
      if (filter === 'opaque' && !e.opaque) return false;
      if (!q) return true;
      return e.url.toLowerCase().includes(q) || e.method.toLowerCase().includes(q) || String(e.status).includes(q);
    });
  }, [entries, searchQuery, filter]);

  const selected = filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  const handleReplay = async (entry: NetworkEntry) => {
    setReplaying(true);
    try {
      const res = await sharedNetworkHook.replay(entry);
      setSelectedId(res.id);
      onNotify(`Replayed: HTTP ${res.status} (${res.durationMs}ms)`);
    } finally {
      setReplaying(false);
    }
  };

  const handleSendEdited = async () => {
    if (!editReq || !editReq.url.trim()) return;
    let parsedHeaders: Record<string, string> = {};
    try {
      if (editReq.headersJson.trim()) parsedHeaders = JSON.parse(editReq.headersJson);
    } catch {
      onNotify('Headers must be valid JSON.');
      return;
    }
    setReplaying(true);
    try {
      const res = await sharedNetworkHook.replay({
        method: editReq.method,
        url: editReq.url.trim(),
        requestHeaders: parsedHeaders,
        requestBody: editReq.body ? editReq.body : null,
      });
      setEditReq(null);
      setSelectedId(res.id);
      onNotify(`Sent ${res.method}: HTTP ${res.status} (${res.durationMs}ms)`);
    } finally {
      setReplaying(false);
    }
  };

  const handleParseCurl = () => {
    const raw = curlInput.trim();
    if (!raw) {
      onNotify('Paste a cURL command first.');
      return;
    }
    const parsed = parseCurlCommand(raw);
    if (!parsed || !parsed.url) {
      onNotify('Could not find a URL in that cURL command.');
      return;
    }
    setEditReq({
      method: parsed.method || 'GET',
      url: parsed.url,
      headersJson: JSON.stringify(parsed.headers ?? {}, null, 2),
      body: parsed.body ?? '',
    });
    setShowCurlBox(false);
    setCurlInput('');
    setSubTab('http');
    onNotify(`Parsed ${parsed.method} ${parsed.url}`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar">
        <div class="copi-subtabs">
          <button type="button" class={`copi-subtab ${subTab === 'http' ? 'active' : ''}`} onClick={() => setSubTab('http')}>
            HTTP ({entries.length})
          </button>
          <button type="button" class={`copi-subtab ${subTab === 'raw' ? 'active' : ''}`} onClick={() => setSubTab('raw')}>
            Raw (MV3)
          </button>
          <button type="button" class={`copi-subtab ${subTab === 'ws' ? 'active' : ''}`} onClick={() => setSubTab('ws')}>
            WebSocket ({wsFrames.length})
          </button>
          <button type="button" class={`copi-subtab ${subTab === 'mocks' ? 'active' : ''}`} onClick={() => setSubTab('mocks')}>
            Mock / Block ({mockRules.filter((r) => r.enabled).length})
          </button>
        </div>

        {canHookPage ? (
          <>
            <button
              type="button" class={`copi-btn sm ${installed && !paused ? 'primary' : ''}`}
              onClick={() => {
                if (!installed) {
                  sharedNetworkHook.install();
                  onNotify('Network hook enabled.');
                } else {
                  sharedNetworkHook.setPaused(!paused);
                }
              }}
            >
              {!installed ? dict.enableHook : paused ? 'Resume' : <><DotIcon /> Capturing</>}
            </button>
            {subTab === 'http' && (
              <div class="copi-subtabs">
                {(['all', 'GET', 'POST', 'err', 'slow', 'fetch', 'xhr', 'beacon', 'opaque'] as NetFilter[]).map((f) => (
                  <button key={f} type="button" class={`copi-subtab ${filter === f ? 'active' : ''}`} onClick={() => setFilter(f)}>
                    {f === 'all' ? 'All' : f === 'err' ? '4xx/Err' : f === 'slow' ? '>500ms' : f}
                  </button>
                ))}
              </div>
            )}
            <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
              <button
                type="button" class={`copi-btn sm ${showCurlBox ? 'primary' : ''}`}
                onClick={() => {
                  setSubTab('http');
                  setShowCurlBox((v) => {
                    const next = !v;
                    if (next && detailMode === 'min') setDetailMode('open');
                    return next;
                  });
                }}
              >
                Paste cURL
              </button>
              <M3ActionMenu
                label={dict.exportBtn}
                ariaLabel="Network export menu"
                disabled={entries.length === 0 && wsFrames.length === 0}
                items={[
                  { id: 'copy', label: 'Copy JSON log', onSelect: () => onCopy(sharedNetworkHook.exportJson(), 'Network JSON copied') },
                  {
                    id: 'har',
                    label: 'Download HAR 1.2',
                    hint: '.har',
                    disabled: entries.length === 0,
                    onSelect: () => {
                      downloadTextFile(`copi-network-${Date.now()}.har`, buildHarLog(entries, currentUrl), 'application/json');
                      onNotify(`Exported ${entries.length} request(s) as .har`);
                    },
                  },
                ]}
              />
              <button
                type="button" class="copi-btn danger sm"
                disabled={subTab === 'ws' ? wsFrames.length === 0 : entries.length === 0}
                onClick={() => (subTab === 'ws' ? sharedNetworkHook.clearWs() : sharedNetworkHook.clear())}
              >
                <TrashIcon /> {dict.clear}
              </button>
            </div>
          </>
        ) : (
          <span style={{ fontSize: '12px', color: 'var(--md-on-surface-variant)' }}>
            Enable In-Page Overlay from the popup to intercept fetch/XHR/WebSocket traffic.
          </span>
        )}
      </div>

      {subTab === 'http' && (
        <div class={`copi-split detail-${detailMode}`}>
          <div class="copi-list-pane">
            {filtered.length === 0 ? (
              <div class="copi-empty">{dict.networkEmpty}</div>
            ) : (
              filtered.map((e) => (
                <div
                  key={e.id} class={`copi-row ${selected?.id === e.id ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedId(e.id);
                    setEditReq(null);
                    if (detailMode === 'min') setDetailMode('open');
                  }}
                >
                  <div class="copi-row-top">
                    <span class={`copi-badge ${e.kind === 'beacon' ? 'sky' : 'violet'}`}>{e.method}</span>
                    {(() => {
                      const sm = statusBadgeMeta(e);
                      return <span class={`copi-badge ${sm.cls}`}>{sm.text}</span>;
                    })()}
                    {e.mocked && <span class="copi-badge amber">MOCK</span>}
                    <span class={`copi-badge ${e.durationMs >= 500 ? 'amber' : 'muted'}`}>{e.durationMs}ms</span>
                    <span style={{ marginLeft: 'auto', fontSize: '10.5px', color: 'var(--md-on-surface-muted)' }}>
                      {e.kind.toUpperCase()}
                    </span>
                    <button
                      type="button" class="copi-row-copy" title="Copy as cURL" aria-label={`Copy cURL for ${e.url}`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onCopy(buildCurlFromNetwork(e), 'cURL copied');
                      }}
                    >
                      <CopyIcon size={13} />
                    </button>
                  </div>
                  <div class="copi-row-val" style={{ color: 'var(--md-on-surface-variant)' }}>
                    {e.url}
                  </div>
                </div>
              ))
            )}
          </div>

          <div class="copi-detail-pane">
            <DetailBar
              label={editReq ? `Edit ${editReq.method}` : selected ? `${selected.method} ${selected.status || 'ERR'} · ${selected.url}` : 'Detail'}
              mode={detailMode}
              onModeChange={setDetailMode}
              onQuickCopy={selected ? () => onCopy(buildCurlFromNetwork(selected), 'cURL copied') : undefined}
              quickCopyTitle="Copy as cURL"
            />
            <div class="copi-detail-content">
              {showCurlBox && (
                <div class="copi-card" style={{ marginBottom: '10px' }}>
                  <div class="copi-card-title">
                    <span>Import cURL into Edit &amp; Replay</span>
                    <button type="button" class="copi-btn sm" onClick={() => setShowCurlBox(false)}>Close</button>
                  </div>
                  <textarea
                    class="copi-textarea" style={{ minHeight: '96px', marginBottom: '8px' }}
                    placeholder="Paste curl -X POST 'https://...' -H '...' --data-raw '...'"
                    value={curlInput} onInput={(e) => setCurlInput((e.target as HTMLTextAreaElement).value)}
                  />
                  <button type="button" class="copi-btn primary sm" onClick={handleParseCurl}>
                    Parse &amp; Load
                  </button>
                </div>
              )}
              {editReq ? (
                <div class="copi-card">
                  <div class="copi-card-title">
                    <span>Edit &amp; Replay Request</span>
                    <button type="button" class="copi-btn sm" onClick={() => setEditReq(null)}>Cancel</button>
                  </div>
                  <div class="copi-form-grid">
                    <label class="copi-field">
                      <span class="copi-label">Method</span>
                      <M3Select
                        value={editReq.method}
                        options={['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'].map((m) => ({ value: m, label: m }))}
                        onChange={(val) => setEditReq({ ...editReq, method: val })}
                        ariaLabel="Replay HTTP method"
                        style={{ width: '100%' }}
                      />
                    </label>
                    <label class="copi-field full">
                      <span class="copi-label">URL</span>
                      <input class="copi-input" value={editReq.url} onInput={(e) => setEditReq({ ...editReq, url: (e.target as HTMLInputElement).value })} />
                    </label>
                    <label class="copi-field full">
                      <span class="copi-label">Headers (JSON)</span>
                      <textarea class="copi-textarea" value={editReq.headersJson} onInput={(e) => setEditReq({ ...editReq, headersJson: (e.target as HTMLTextAreaElement).value })} />
                    </label>
                    <label class="copi-field full">
                      <span class="copi-label">Body</span>
                      <textarea class="copi-textarea" value={editReq.body} onInput={(e) => setEditReq({ ...editReq, body: (e.target as HTMLTextAreaElement).value })} />
                    </label>
                  </div>
                  <div style={{ marginTop: '10px', display: 'flex', gap: '8px' }}>
                    <button type="button" class="copi-btn primary" disabled={replaying} onClick={handleSendEdited}>
                      Send Request
                    </button>
                  </div>
                </div>
              ) : selected ? (
                <div>
                  <div class="copi-card">
                    <div class="copi-card-title">
                      <span>{selected.method} · HTTP {selected.status}</span>
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                        {canHookPage && (
                          <>
                            <button type="button" class="copi-btn primary sm" disabled={replaying} onClick={() => handleReplay(selected)}>
                              <RefreshIcon /> {dict.replay}
                            </button>
                            <button
                              type="button" class="copi-btn sm"
                              onClick={() => setEditReq({
                                method: selected.method, url: selected.url,
                                headersJson: JSON.stringify(selected.requestHeaders, null, 2),
                                body: selected.requestBody ?? '',
                              })}
                            >
                              {dict.editReplay}
                            </button>
                          </>
                        )}
                        <button type="button" class="copi-btn sm" onClick={() => onCopy(buildCurlFromNetwork(selected), 'cURL copied')}>
                          <CopyIcon /> cURL
                        </button>
                        <button type="button" class="copi-btn sm" onClick={() => onCopy(buildFetchFromNetwork(selected), 'fetch() copied')}>
                          <CopyIcon /> fetch
                        </button>
                        <button type="button" class="copi-btn sm" onClick={() => onCopy(buildPythonFromNetwork(selected), 'Python requests copied')}>
                          <CopyIcon /> Py
                        </button>
                        {selected.responseBody && (
                          <button type="button" class="copi-btn sm" onClick={() => onCopy(selected.responseBody!, 'Response body copied')}>
                            <CopyIcon /> Resp
                          </button>
                        )}
                      </div>
                    </div>
                    <div style={{ fontFamily: 'var(--md-mono)', fontSize: '11.5px', overflowWrap: 'anywhere' }}>
                      {selected.url}
                    </div>
                    {selected.opaque && (
                      <div class="copi-notice" style={{ marginTop: '6px', borderRadius: '8px' }}>
                        Opaque no-cors response: browser hides status code &amp; body across origins (request still succeeded at transport level).
                      </div>
                    )}
                    {selected.aborted && (
                      <div class="copi-notice" style={{ marginTop: '6px', borderRadius: '8px' }}>
                        Request aborted by page script / AbortController (normal during fast navigation or search typing).
                      </div>
                    )}
                    {selected.error && <div class="copi-diff-del" style={{ marginTop: '6px' }}>{selected.error}</div>}
                    {selected.status === 0 && !selected.error && !selected.opaque && !selected.aborted && (
                      <div class="copi-diff-del" style={{ marginTop: '6px' }}>
                        Status 0: blocked by browser/adblock, CORS rejected, or offline.
                      </div>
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

                  {selected.responseBody && <ValueInspector value={selected.responseBody} onCopy={onCopy} />}
                </div>
              ) : (
                <div class="copi-empty">{dict.networkSelect}</div>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab === 'raw' && (
        <WebRequestPane
          adapter={adapter}
          selectedTabId={selectedTabId}
          searchQuery={searchQuery}
          onRefreshCookies={onRefreshCookies}
          onNotify={onNotify}
          onCopy={onCopy}
        />
      )}

      {(subTab === 'ws' || subTab === 'mocks') && (
        <NetworkMocksPane
          mode={subTab}
          dict={dict}
          wsFrames={wsFrames}
          mockRules={mockRules}
          onMockRulesChange={onMockRulesChange}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
