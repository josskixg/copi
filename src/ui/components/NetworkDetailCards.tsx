import { Fragment, type JSX } from 'preact';
import { useState } from 'preact/hooks';
import { buildCurlFromNetwork, buildFetchFromNetwork, buildPythonFromNetwork } from '../../core/network';
import type { NetworkEntry } from '../../types';
import { CopyIcon, RefreshIcon } from '../icons';
import { M3ActionMenu, type M3ActionMenuItem } from './M3Menu';
import { ValueInspector } from './ValueInspector';

export type NetworkDetailTab = 'headers' | 'payload' | 'preview' | 'response';

export interface NetworkDetailCardsProps {
  selected: NetworkEntry;
  canHookPage: boolean;
  replaying: boolean;
  onReplay: (entry: NetworkEntry) => void;
  onEditReplay: (entry: NetworkEntry) => void;
  onCopy: (text: string, label?: string) => void;
}

export function extractQueryParams(rawUrl: string): Array<[string, string]> {
  try {
    const base = typeof location !== 'undefined' ? location.href : 'http://localhost';
    const parsed = new URL(rawUrl, base);
    return Array.from(parsed.searchParams.entries());
  } catch {
    return [];
  }
}

function tryParseJson(raw: string): { ok: true; data: unknown; pretty: string } | { ok: false } {
  const trimmed = raw.trim();
  if ((!trimmed.startsWith('{') || !trimmed.endsWith('}')) && (!trimmed.startsWith('[') || !trimmed.endsWith(']'))) {
    return { ok: false };
  }
  try {
    const data = JSON.parse(trimmed);
    return { ok: true, data, pretty: JSON.stringify(data, null, 2) };
  } catch {
    return { ok: false };
  }
}

function parseFormPairs(raw: string): Array<[string, string]> | null {
  if (!raw || raw.trim().startsWith('{') || raw.trim().startsWith('[') || !raw.includes('=')) return null;
  try {
    const params = new URLSearchParams(raw);
    const list = Array.from(params.entries());
    return list.length > 0 ? list : null;
  } catch {
    return null;
  }
}

function statusDotColor(entry: NetworkEntry): string {
  if (entry.error || entry.aborted || entry.status === 0 || entry.status >= 400) return 'var(--md-error)';
  if (entry.status >= 300) return 'var(--md-primary)';
  return 'var(--md-tertiary)';
}

function KvRows({ rows }: { rows: ReadonlyArray<readonly [string, string]> }): JSX.Element {
  return (
    <div class="copi-dt-kv">
      {rows.map(([k, v], i) => (
        <Fragment key={`${k}-${i}`}>
          <span class="copi-dt-k">{k}</span>
          <span class="copi-dt-v">{v}</span>
        </Fragment>
      ))}
    </div>
  );
}

export function NetworkDetailCards({
  selected,
  canHookPage,
  replaying,
  onReplay,
  onEditReplay,
  onCopy,
}: NetworkDetailCardsProps): JSX.Element {
  const [tab, setTab] = useState<NetworkDetailTab>('headers');
  const [rawPayload, setRawPayload] = useState(false);

  const reqHeaders = Object.entries(selected.requestHeaders ?? {});
  const resHeaders = Object.entries(selected.responseHeaders ?? {});
  const queryParams = extractQueryParams(selected.url);
  const bodyJson = selected.requestBody ? tryParseJson(selected.requestBody) : null;
  const bodyForm = selected.requestBody && (!bodyJson || !bodyJson.ok) ? parseFormPairs(selected.requestBody) : null;
  const payloadCount = queryParams.length + (selected.requestBody ? 1 : 0);

  const generalRows: Array<[string, string]> = [
    ['Request URL', selected.url],
    ['Request Method', selected.method],
    ['Status Code', `${selected.status}${selected.statusText ? ` ${selected.statusText}` : ''}`],
    ['Type', selected.kind.toUpperCase()],
    ['Duration', `${selected.durationMs} ms`],
  ];
  if (selected.credentials) generalRows.push(['Credentials', selected.credentials]);
  generalRows.push(['Time', new Date(selected.timestamp).toLocaleTimeString()]);

  const copyMenuItems: M3ActionMenuItem[] = [
    { id: 'url', label: 'Copy URL', onSelect: () => onCopy(selected.url, 'Request URL copied') },
    { id: 'curl', label: 'Copy as cURL', onSelect: () => onCopy(buildCurlFromNetwork(selected), 'cURL copied') },
    { id: 'fetch', label: 'Copy as fetch()', onSelect: () => onCopy(buildFetchFromNetwork(selected), 'fetch() copied') },
    { id: 'py', label: 'Copy as Python', onSelect: () => onCopy(buildPythonFromNetwork(selected), 'Python requests copied') },
  ];
  if (selected.responseBody) {
    copyMenuItems.push({ id: 'resp', label: 'Copy response body', onSelect: () => onCopy(selected.responseBody!, 'Response body copied') });
  }
  if (canHookPage) {
    copyMenuItems.push({ id: 'edit', label: 'Edit & Replay', onSelect: () => onEditReplay(selected) });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-dt-bar" role="tablist" aria-label="Request inspector sections">
        <div class="copi-dt-tabs">
          <button type="button" role="tab" aria-selected={tab === 'headers'} class={`copi-dt-tab ${tab === 'headers' ? 'active' : ''}`} onClick={() => setTab('headers')}>
            Headers
          </button>
          <button type="button" role="tab" aria-selected={tab === 'payload'} class={`copi-dt-tab ${tab === 'payload' ? 'active' : ''}`} onClick={() => setTab('payload')}>
            Payload {payloadCount > 0 && <span class="copi-dt-count">{payloadCount}</span>}
          </button>
          <button type="button" role="tab" aria-selected={tab === 'preview'} class={`copi-dt-tab ${tab === 'preview' ? 'active' : ''}`} onClick={() => setTab('preview')}>
            Preview
          </button>
          <button type="button" role="tab" aria-selected={tab === 'response'} class={`copi-dt-tab ${tab === 'response' ? 'active' : ''}`} onClick={() => setTab('response')}>
            Response
          </button>
        </div>

        <div class="copi-dt-actions">
          {canHookPage && (
            <button type="button" class="copi-btn sm" disabled={replaying} onClick={() => onReplay(selected)} style={{ height: '26px', padding: '0 10px' }}>
              <RefreshIcon size={12} /> Replay
            </button>
          )}
          <M3ActionMenu label="Copy" icon={<CopyIcon size={12} />} items={copyMenuItems} ariaLabel="Copy request options" />
        </div>
      </div>

      <div class="copi-dt-scroll">
        {(selected.opaque || selected.aborted || selected.error || (selected.status === 0 && !selected.opaque && !selected.aborted)) && (
          <div style={{ padding: '8px 12px 0' }}>
            {selected.opaque && (
              <div class="copi-notice" style={{ borderRadius: '8px' }}>
                Opaque no-cors response: browser hides status code &amp; body across origins.
              </div>
            )}
            {selected.aborted && (
              <div class="copi-notice" style={{ borderRadius: '8px' }}>
                Request aborted by page script / AbortController.
              </div>
            )}
            {selected.error && <div class="copi-diff-del">{selected.error}</div>}
            {selected.status === 0 && !selected.error && !selected.opaque && !selected.aborted && (
              <div class="copi-diff-del">Status 0: blocked by browser/adblock, CORS rejected, or offline.</div>
            )}
          </div>
        )}

        {tab === 'headers' && (
          <>
            <details class="copi-dt-section" open>
              <summary class="copi-dt-summary">
                <span>General</span>
                <span class="copi-dt-summary-actions">
                  <button type="button" class="copi-dt-link-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onCopy(selected.url, 'Request URL copied'); }}>
                    Copy URL
                  </button>
                </span>
              </summary>
              <div class="copi-dt-kv">
                {generalRows.map(([k, v]) => (
                  <Fragment key={k}>
                    <span class="copi-dt-k">{k}</span>
                    <span class="copi-dt-v">
                      {k === 'Status Code' && <span class="copi-dt-status-dot" style={{ background: statusDotColor(selected) }} />}
                      {v}
                    </span>
                  </Fragment>
                ))}
              </div>
            </details>

            <details class="copi-dt-section" open>
              <summary class="copi-dt-summary">
                <span>Response Headers ({resHeaders.length})</span>
                {resHeaders.length > 0 && (
                  <span class="copi-dt-summary-actions">
                    <button type="button" class="copi-dt-link-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onCopy(resHeaders.map(([k, v]) => `${k}: ${v}`).join('\n'), 'Response headers copied'); }}>
                      Copy
                    </button>
                  </span>
                )}
              </summary>
              {resHeaders.length > 0 ? (
                <KvRows rows={resHeaders} />
              ) : (
                <div class="copi-dt-note">No response headers exposed to page JS (CORS/opaque/blocked).</div>
              )}
            </details>

            <details class="copi-dt-section" open>
              <summary class="copi-dt-summary">
                <span>Request Headers ({reqHeaders.length})</span>
                {reqHeaders.length > 0 && (
                  <span class="copi-dt-summary-actions">
                    <button type="button" class="copi-dt-link-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onCopy(reqHeaders.map(([k, v]) => `${k}: ${v}`).join('\n'), 'Request headers copied'); }}>
                      Copy
                    </button>
                  </span>
                )}
              </summary>
              {reqHeaders.length > 0 ? (
                <KvRows rows={reqHeaders} />
              ) : (
                <div class="copi-dt-note">No explicit JS request headers set. Browser-managed headers (Cookie, User-Agent, Sec-*) are visible in Extension Raw (MV3).</div>
              )}
            </details>
          </>
        )}

        {tab === 'payload' && (
          <>
            {queryParams.length > 0 && (
              <details class="copi-dt-section" open>
                <summary class="copi-dt-summary">
                  <span>Query String Parameters ({queryParams.length})</span>
                  <span class="copi-dt-summary-actions">
                    <button type="button" class="copi-dt-link-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onCopy(queryParams.map(([k, v]) => `${k}=${v}`).join('\n'), 'Query params copied'); }}>
                      Copy
                    </button>
                  </span>
                </summary>
                <KvRows rows={queryParams} />
              </details>
            )}
            {selected.requestBody ? (
              <details class="copi-dt-section" open>
                <summary class="copi-dt-summary">
                  <span>Request Payload</span>
                  <span class="copi-dt-summary-actions">
                    <button type="button" class="copi-dt-link-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setRawPayload((v) => !v); }}>
                      {rawPayload ? 'view parsed' : 'view source'}
                    </button>
                    <button type="button" class="copi-dt-link-btn" onClick={(e) => { e.preventDefault(); e.stopPropagation(); onCopy(selected.requestBody!, 'Request payload copied'); }}>
                      Copy
                    </button>
                  </span>
                </summary>
                {!rawPayload && bodyForm ? (
                  <KvRows rows={bodyForm} />
                ) : (
                  <pre class="copi-dt-raw">{!rawPayload && bodyJson?.ok ? bodyJson.pretty : selected.requestBody}</pre>
                )}
              </details>
            ) : queryParams.length === 0 ? (
              <div class="copi-empty">No query parameters or request body.</div>
            ) : null}
          </>
        )}

        {tab === 'preview' && (
          selected.responseBody ? (
            <div style={{ padding: '10px 12px' }}>
              <ValueInspector value={selected.responseBody} onCopy={onCopy} />
            </div>
          ) : (
            <div class="copi-empty">No response preview available (empty, 204/304, opaque, or pending).</div>
          )
        )}

        {tab === 'response' && (
          selected.responseBody ? (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '6px 12px', borderBottom: '1px solid var(--md-outline-variant)', background: 'var(--md-surface-container-low)' }}>
                <span style={{ fontSize: '11px', color: 'var(--md-on-surface-muted)' }}>{selected.responseBody.length} chars</span>
                <button type="button" class="copi-dt-link-btn" onClick={() => onCopy(selected.responseBody!, 'Response body copied')}>
                  Copy response
                </button>
              </div>
              <pre class="copi-dt-raw">{selected.responseBody}</pre>
            </div>
          ) : (
            <div class="copi-empty">This request has no readable response body.</div>
          )
        )}
      </div>
    </div>
  );
}
