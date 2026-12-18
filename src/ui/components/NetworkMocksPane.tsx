import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import type { I18nDict } from '../../core/i18n';
import { sharedNetworkHook } from '../../core/network';
import type { MockRule, WebSocketFrame } from '../../types';
import { PlusIcon, TrashIcon } from '../icons';

export interface NetworkMocksPaneProps {
  mode: 'ws' | 'mocks';
  dict: I18nDict;
  wsFrames: WebSocketFrame[];
  mockRules: MockRule[];
  onMockRulesChange?: (rules: MockRule[]) => void;
  onNotify: (msg: string) => void;
}

export function NetworkMocksPane({
  mode,
  dict,
  wsFrames,
  mockRules,
  onMockRulesChange,
  onNotify,
}: NetworkMocksPaneProps): JSX.Element {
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

  if (mode === 'ws') {
    return (
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px', overscrollBehavior: 'contain' }}>
        {wsFrames.length === 0 ? (
          <div class="copi-empty">{dict.wsEmpty}</div>
        ) : (
          wsFrames.map((f) => (
            <div key={f.id} class="copi-card" style={{ padding: '10px' }}>
              <div class="copi-card-title" style={{ marginBottom: '6px' }}>
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                  <span
                    class={`copi-badge ${
                      f.direction === 'send'
                        ? 'amber'
                        : f.direction === 'receive'
                          ? 'green'
                          : f.direction === 'error'
                            ? 'red'
                            : 'sky'
                    }`}
                  >
                    {f.direction.toUpperCase()}
                  </span>
                  <span style={{ fontFamily: 'var(--md-mono)', fontSize: '11px', overflowWrap: 'anywhere' }}>
                    {f.url}
                  </span>
                </div>
                <span style={{ fontSize: '10.5px', fontVariantNumeric: 'tabular-nums' }}>
                  {new Date(f.timestamp).toLocaleTimeString()} · {f.size} B
                </span>
              </div>
              <pre class="copi-pre" style={{ maxHeight: '140px' }}>
                {f.data}
              </pre>
            </div>
          ))
        )}
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflowY: 'auto', padding: '12px 14px', overscrollBehavior: 'contain' }}>
      <div class="copi-card">
        <div class="copi-card-title">
          <span>Add Block / Mock Rule (fetch &amp; XHR block)</span>
        </div>
        <div class="copi-form-grid">
          <label class="copi-field">
            <span class="copi-label">Method</span>
            <select
              class="copi-select"
              value={newRule.method}
              onChange={(e) => setNewRule({ ...newRule, method: (e.target as HTMLSelectElement).value })}
            >
              {['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'].map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </label>
          <label class="copi-field">
            <span class="copi-label">Action</span>
            <select
              class="copi-select"
              value={newRule.action}
              onChange={(e) => setNewRule({ ...newRule, action: (e.target as HTMLSelectElement).value as 'block' | 'mock' })}
            >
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
                <input
                  class="copi-input"
                  type="number"
                  value={newRule.status}
                  onInput={(e) => setNewRule({ ...newRule, status: (e.target as HTMLInputElement).value })}
                />
              </label>
              <label class="copi-field full">
                <span class="copi-label">Mock Response Body</span>
                <textarea
                  class="copi-textarea"
                  value={newRule.responseBody}
                  onInput={(e) => setNewRule({ ...newRule, responseBody: (e.target as HTMLTextAreaElement).value })}
                />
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
            {r.action === 'mock' && (
              <pre class="copi-pre" style={{ maxHeight: '100px' }}>
                HTTP {r.status} · {r.responseBody}
              </pre>
            )}
          </div>
        ))
      )}
    </div>
  );
}
