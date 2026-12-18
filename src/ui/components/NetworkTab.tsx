import type { JSX } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import { parseCurlCommand } from '../../core/formats';
import { buildCurlFromNetwork, buildFetchFromNetwork, buildHarLog, sharedNetworkHook } from '../../core/network';
import type { I18nDict } from '../../core/i18n';
import { downloadTextFile } from '../../core/page-utils';
import type { MockRule, NetworkEntry, WebSocketFrame } from '../../types';
import { CopyIcon, PlusIcon, RefreshIcon, TrashIcon } from '../icons';
import { ValueInspector } from './ValueInspector';

interface NetworkTabProps {
  dict: I18nDict;
  entries: NetworkEntry[];
  wsFrames: WebSocketFrame[];
  mockRules: MockRule[];
  canHookPage: boolean;
  currentUrl?: string;
  searchQuery: string;
  onMockRulesChange?: (rules: MockRule[]) => void;
  onNotify: (msg: string) => void;
  onCopy: (text: string, label?: string) => void;
}

type NetSubTab = 'http' | 'ws' | 'mocks';
type NetFilter = 'all' | 'GET' | 'POST' | 'err' | 'fetch' | 'xhr';

export function NetworkTab({
  dict,
  entries,
  wsFrames,
  mockRules,
  canHookPage,
  currentUrl,
  searchQuery,
  onMockRulesChange,
  onNotify,
  onCopy,
}: NetworkTabProps): JSX.Element {
  const [subTab, setSubTab] = useState<NetSubTab>('http');
  const [filter, setFilter] = useState<NetFilter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replaying, setReplaying] = useState(false);

  // Edit & Replay state
  const [editReq, setEditReq] = useState<{
    method: string;
    url: string;
    headersJson: string;
    body: string;
  } | null>(null);
  const [curlInput, setCurlInput] = useState('');
  const [showCurlBox, setShowCurlBox] = useState(false);

  // Mock / Block rule form
  const [newRule, setNewRule] = useState<{
    method: string;
    urlPattern: string;
    action: 'block' | 'mock';
    status: string;
    responseBody: string;
  }>({
    method: 'ALL',
    urlPattern: '',
    action: 'mock',
    status: '200',
    responseBody: '{\n  "mocked": true\n}',
  });

  const installed = sharedNetworkHook.isInstalled();
  const paused = sharedNetworkHook.isPaused();

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((e) => {
      if (filter === 'GET' && e.method !== 'GET') return false;
      if (filter === 'POST' && e.method !== 'POST') return false;
      if (filter === 'err' && e.status >= 200 && e.status < 400) return false;
      if (filter === 'fetch' && e.kind !== 'fetch') return false;
      if (filter === 'xhr' && e.kind !== 'xhr') return false;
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
      if (editReq.headersJson.trim()) {
        parsedHeaders = JSON.parse(editReq.headersJson);
      }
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

  const handleAddMock = () => {
    if (!newRule.urlPattern.trim()) {
      onNotify('URL substring pattern is required.');
      return;
    }
    sharedNetworkHook.addMockRule({
      id: `mock-${Date.now().toString(36)}`,
      enabled: true,
      method: newRule.method,
      urlPattern: newRule.urlPattern.trim(),
      action: newRule.action,
      status: Number(newRule.status) || 200,
      contentType: 'application/json',
      responseBody: newRule.responseBody,
    });
    onMockRulesChange?.(sharedNetworkHook.getMockRules());
    setNewRule({ ...newRule, urlPattern: '' });
    onNotify('Intercept rule added.');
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
              type="button"
              class={`copi-btn sm ${installed && !paused ? 'primary' : ''}`}
              onClick={() => {
                if (!installed) {
                  sharedNetworkHook.install();
                  onNotify('Network hook enabled.');
                } else {
                  sharedNetworkHook.setPaused(!paused);
                }
              }}
            >
              {!installed ? dict.enableHook : paused ? 'Resume' : '● Capturing'}
            </button>
            {subTab === 'http' && (
              <div class="copi-subtabs">
                {(['all', 'GET', 'POST', 'err', 'fetch', 'xhr'] as NetFilter[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    class={`copi-subtab ${filter === f ? 'active' : ''}`}
                    onClick={() => setFilter(f)}
                  >
                    {f === 'all' ? 'All' : f === 'err' ? '4xx/Err' : f}
                  </button>
                ))}
              </div>
            )}
            <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
              <button
                type="button"
                class={`copi-btn sm ${showCurlBox ? 'primary' : ''}`}
                onClick={() => {
                  setSubTab('http');
                  setShowCurlBox((v) => !v);
                }}
              >
                Paste cURL
              </button>
              <button
                type="button"
                class="copi-btn sm"
                disabled={entries.length === 0}
                onClick={() => {
                  downloadTextFile(`copi-network-${Date.now()}.har`, buildHarLog(entries, currentUrl), 'application/json');
                  onNotify(`Exported ${entries.length} request(s) as .har`);
                }}
              >
                .har
              </button>
              <button
                type="button"
                class="copi-btn sm"
                disabled={entries.length === 0 && wsFrames.length === 0}
                onClick={() => onCopy(sharedNetworkHook.exportJson(), 'Network JSON copied')}
              >
                <CopyIcon /> {dict.exportBtn}
              </button>
              <button
                type="button"
                class="copi-btn danger sm"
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
        <div class="copi-split">
          <div class="copi-list-pane">
            {filtered.length === 0 ? (
              <div class="copi-empty">{dict.networkEmpty}</div>
            ) : (
              filtered.map((e) => (
                <div
                  key={e.id}
                  class={`copi-row ${selected?.id === e.id ? 'selected' : ''}`}
                  onClick={() => {
                    setSelectedId(e.id);
                    setEditReq(null);
                  }}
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
                    {e.mocked && <span class="copi-badge amber">MOCK</span>}
                    <span class="copi-badge muted">{e.durationMs}ms</span>
                    <span style={{ marginLeft: 'auto', fontSize: '10.5px', color: 'var(--md-on-surface-muted)' }}>
                      {e.kind.toUpperCase()}
                    </span>
                  </div>
                  <div class="copi-row-val" style={{ color: 'var(--md-on-surface-variant)' }}>
                    {e.url}
                  </div>
                </div>
              ))
            )}
          </div>

          <div class="copi-detail-pane">
            {showCurlBox && (
              <div class="copi-card" style={{ marginBottom: '10px' }}>
                <div class="copi-card-title">
                  <span>Import cURL into Edit &amp; Replay</span>
                  <button type="button" class="copi-btn sm" onClick={() => setShowCurlBox(false)}>Close</button>
                </div>
                <textarea
                  class="copi-textarea"
                  style={{ minHeight: '96px', marginBottom: '8px' }}
                  placeholder="Paste curl -X POST 'https://...' -H '...' --data-raw '...'"
                  value={curlInput}
                  onInput={(e) => setCurlInput((e.target as HTMLTextAreaElement).value)}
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
                    <select class="copi-select" value={editReq.method} onChange={(e) => setEditReq({ ...editReq, method: (e.target as HTMLSelectElement).value })}>
                      {['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'HEAD'].map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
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
                            type="button"
                            class="copi-btn sm"
                            onClick={() =>
                              setEditReq({
                                method: selected.method,
                                url: selected.url,
                                headersJson: JSON.stringify(selected.requestHeaders, null, 2),
                                body: selected.requestBody ?? '',
                              })
                            }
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
                    </div>
                  </div>
                  <div style={{ fontFamily: 'var(--md-mono)', fontSize: '11.5px', overflowWrap: 'anywhere' }}>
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

                {selected.responseBody && <ValueInspector value={selected.responseBody} onCopy={onCopy} />}
              </div>
            ) : (
              <div class="copi-empty">{dict.networkSelect}</div>
            )}
          </div>
        </div>
      )}

      {subTab === 'ws' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px', overscrollBehavior: 'contain' }}>
          {wsFrames.length === 0 ? (
            <div class="copi-empty">{dict.wsEmpty}</div>
          ) : (
            wsFrames.map((f) => (
              <div key={f.id} class="copi-card" style={{ padding: '10px' }}>
                <div class="copi-card-title" style={{ marginBottom: '6px' }}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <span class={`copi-badge ${f.direction === 'send' ? 'amber' : f.direction === 'receive' ? 'green' : f.direction === 'error' ? 'red' : 'sky'}`}>
                      {f.direction.toUpperCase()}
                    </span>
                    <span style={{ fontFamily: 'var(--md-mono)', fontSize: '11px', overflowWrap: 'anywhere' }}>{f.url}</span>
                  </div>
                  <span style={{ fontSize: '10.5px', fontVariantNumeric: 'tabular-nums' }}>
                    {new Date(f.timestamp).toLocaleTimeString()} · {f.size} B
                  </span>
                </div>
                <pre class="copi-pre" style={{ maxHeight: '140px' }}>{f.data}</pre>
              </div>
            ))
          )}
        </div>
      )}

      {subTab === 'mocks' && (
        <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', overscrollBehavior: 'contain' }}>
          <div class="copi-card">
            <div class="copi-card-title"><span>Add Block / Mock Rule (fetch &amp; XHR block)</span></div>
            <div class="copi-form-grid">
              <label class="copi-field">
                <span class="copi-label">Method</span>
                <select class="copi-select" value={newRule.method} onChange={(e) => setNewRule({ ...newRule, method: (e.target as HTMLSelectElement).value })}>
                  {['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>
              <label class="copi-field">
                <span class="copi-label">Action</span>
                <select class="copi-select" value={newRule.action} onChange={(e) => setNewRule({ ...newRule, action: (e.target as HTMLSelectElement).value as 'block' | 'mock' })}>
                  <option value="mock">Mock JSON Response</option>
                  <option value="block">Block Request</option>
                </select>
              </label>
              <label class="copi-field full">
                <span class="copi-label">URL Contains</span>
                <input
                  class="copi-input"
                  placeholder="/api/ping"
                  value={newRule.urlPattern}
                  onInput={(e) => setNewRule({ ...newRule, urlPattern: (e.target as HTMLInputElement).value })}
                />
              </label>
              {newRule.action === 'mock' && (
                <>
                  <label class="copi-field">
                    <span class="copi-label">Status Code</span>
                    <input class="copi-input" type="number" value={newRule.status} onInput={(e) => setNewRule({ ...newRule, status: (e.target as HTMLInputElement).value })} />
                  </label>
                  <label class="copi-field full">
                    <span class="copi-label">Mock Response Body</span>
                    <textarea class="copi-textarea" value={newRule.responseBody} onInput={(e) => setNewRule({ ...newRule, responseBody: (e.target as HTMLTextAreaElement).value })} />
                  </label>
                </>
              )}
            </div>
            <div style={{ marginTop: '10px' }}>
              <button type="button" class="copi-btn primary" onClick={handleAddMock}>
                <PlusIcon /> Add Rule
              </button>
            </div>
          </div>

          {mockRules.length === 0 ? (
            <div class="copi-empty">{dict.mocksEmpty}</div>
          ) : (
            mockRules.map((r) => (
              <div key={r.id} class="copi-card">
                <div class="copi-card-title" style={{ marginBottom: r.action === 'mock' ? '6px' : 0 }}>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                    <span class={`copi-badge ${r.action === 'block' ? 'red' : 'amber'}`}>{r.action.toUpperCase()}</span>
                    <span class="copi-badge muted">{r.method}</span>
                    <span style={{ fontFamily: 'var(--md-mono)', color: 'var(--md-on-surface)' }}>{r.urlPattern}</span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      class={`copi-btn sm ${r.enabled ? 'primary' : ''}`}
                      onClick={() => {
                        sharedNetworkHook.toggleMockRule(r.id);
                        onMockRulesChange?.(sharedNetworkHook.getMockRules());
                      }}
                    >
                      {r.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                    <button
                      type="button"
                      class="copi-btn danger sm"
                      aria-label="Delete rule"
                      onClick={() => {
                        sharedNetworkHook.removeMockRule(r.id);
                        onMockRulesChange?.(sharedNetworkHook.getMockRules());
                      }}
                    >
                      <TrashIcon />
                    </button>
                  </div>
                </div>
                {r.action === 'mock' && <pre class="copi-pre" style={{ maxHeight: '100px' }}>HTTP {r.status} · {r.responseBody}</pre>}
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
