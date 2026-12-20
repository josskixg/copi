import { Fragment, type JSX } from 'preact';
import { useCallback, useEffect, useMemo, useState } from 'preact/hooks';
import type { CopiAdapter } from '../../adapters/types';
import { parseSetCookieLine } from '../../core/formats';
import { downloadTextFile } from '../../core/page-utils';
import {
  buildCurlFromRawRequest,
  buildFetchFromRawRequest,
  buildPythonFromRawRequest,
  rawRequestMatchesQuery,
} from '../../entries/ext-webrequest';
import type { RawWebRequestEntry } from '../../types';
import { CopyIcon, DotIcon, RefreshIcon, TrashIcon } from '../icons';
import { DetailBar, type DetailPaneMode, initialDetailMode } from './DetailBar';
import { M3ActionMenu } from './M3Menu';
import { NoticeBanner } from './NoticeBanner';

export interface WebRequestPaneProps {
  adapter: CopiAdapter;
  selectedTabId?: number;
  searchQuery: string;
  onRefreshCookies?: () => Promise<void>;
  onNotify: (msg: string) => void;
  onCopy: (text: string, label?: string) => void;
}

type WrFilter = 'all' | 'set-cookie' | 'cookie' | 'xhr' | 'doc' | 'err';

export function WebRequestPane({
  adapter,
  selectedTabId,
  searchQuery,
  onRefreshCookies,
  onNotify,
  onCopy,
}: WebRequestPaneProps): JSX.Element {
  const [entries, setEntries] = useState<RawWebRequestEntry[]>([]);
  const [paused, setPaused] = useState(false);
  const [filter, setFilter] = useState<WrFilter>('all');
  const [allTabs, setAllTabs] = useState(true);
  const [localQuery, setLocalQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [wrTab, setWrTab] = useState<'headers' | 'cookies'>('headers');
  const [detailMode, setDetailMode] = useState<DetailPaneMode>(() => initialDetailMode());

  const load = useCallback(async () => {
    if (!adapter.getWebRequests) return;
    try {
      const res = await adapter.getWebRequests(allTabs ? undefined : selectedTabId);
      setEntries(res.entries ?? []);
      setPaused(Boolean(res.paused));
    } catch {
      // ignore closed background connection
    }
  }, [adapter, allTabs, selectedTabId]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      if (!document.hidden) void load();
    }, 1500);
    return () => window.clearInterval(timer);
  }, [load]);

  const filtered = useMemo(() => {
    const q = localQuery.trim() || searchQuery.trim();
    return entries.filter((e) => {
      if (filter === 'set-cookie' && e.setCookieLines.length === 0) return false;
      if (filter === 'cookie' && !e.cookieHeader) return false;
      if (filter === 'xhr' && e.type !== 'xmlhttprequest') return false;
      if (filter === 'doc' && e.type !== 'main_frame' && e.type !== 'sub_frame') return false;
      if (filter === 'err' && !e.error && (e.statusCode >= 200 && e.statusCode < 400)) return false;
      return rawRequestMatchesQuery(e, q);
    });
  }, [entries, filter, localQuery, searchQuery]);

  const selected = filtered.find((e) => e.id === selectedId) ?? filtered[0] ?? null;

  const handleImportSetCookies = async (lines: string[], reqUrl: string) => {
    let defaultDomain = '';
    try {
      defaultDomain = new URL(reqUrl).hostname;
    } catch {
      // ignore malformed URL
    }
    let count = 0;
    for (const line of lines) {
      const parsed = parseSetCookieLine(line, defaultDomain);
      if (!parsed) continue;
      await adapter.setCookie(parsed);
      count++;
    }
    if (count > 0) await onRefreshCookies?.();
    onNotify(`Imported ${count} Set-Cookie header(s) into Cookies.`);
  };

  if (!adapter.getWebRequests) {
    return (
      <div class="copi-empty" style={{ padding: '28px 18px', maxWidth: '520px', margin: '0 auto' }}>
        <b style={{ color: 'var(--md-on-surface)', display: 'block', marginBottom: '6px' }}>
          Raw Headers (<code>chrome.webRequest</code>) hanya tersedia di mode Extension MV3.
        </b>
        <span>
          Userscript Via (<code>@grant none</code>) dan Bookmarklet berjalan di sandbox JavaScript halaman sehingga browser menyembunyikan header <code>Cookie:</code> dan <code>Set-Cookie:</code> (<code>HttpOnly</code>).
          Pasang <code>copi-extension-chrome</code> atau <code>copi-extension-firefox</code> untuk melihat header mentah layaknya F12 Network.
        </span>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div class="copi-toolbar" style={{ paddingTop: '6px', paddingBottom: '6px' }}>
        <button
          type="button"
          class={`copi-btn sm ${!paused ? 'primary' : ''}`}
          onClick={async () => {
            if (adapter.setWebRequestPaused) {
              const next = await adapter.setWebRequestPaused(!paused);
              setPaused(next);
            }
          }}
        >
          {paused ? 'Resume' : <><DotIcon /> Live MV3</>}
        </button>

        <div class="copi-subtabs">
          {([
            ['all', 'All'],
            ['set-cookie', 'Set-Cookie'],
            ['cookie', 'Cookie'],
            ['xhr', 'XHR/Fetch'],
            ['doc', 'Doc'],
            ['err', '4xx/Err'],
          ] as Array<[WrFilter, string]>).map(([id, label]) => (
            <button key={id} type="button" class={`copi-subtab ${filter === id ? 'active' : ''}`} onClick={() => setFilter(id)}>
              {label}
            </button>
          ))}
        </div>

        <input
          class="copi-input"
          type="text"
          placeholder="Search URL or header..."
          aria-label="Search raw URL or header"
          value={localQuery}
          onInput={(e) => setLocalQuery((e.target as HTMLInputElement).value)}
          style={{ flex: '1 1 150px', minWidth: '120px', maxWidth: '240px', height: '28px', padding: '3px 10px' }}
        />

        <label class="copi-check" style={{ fontSize: '11.5px' }}>
          <input type="checkbox" checked={allTabs} onChange={(e) => setAllTabs((e.target as HTMLInputElement).checked)} />
          All tabs
        </label>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '5px' }}>
          <M3ActionMenu
            label="Export"
            ariaLabel="Raw webRequest export menu"
            disabled={filtered.length === 0}
            items={[
              { id: 'urls', label: 'Copy all URLs', onSelect: () => onCopy(filtered.map((e) => e.url).join('\n'), `Copied ${filtered.length} URL(s)`) },
              {
                id: 'json',
                label: 'Download JSON log',
                hint: '.json',
                onSelect: () => {
                  downloadTextFile('copi-raw-requests.json', JSON.stringify(filtered, null, 2), 'application/json');
                  onNotify(`Exported ${filtered.length} raw request(s) to JSON.`);
                },
              },
            ]}
          />
          <button type="button" class="copi-btn sm" aria-label="Refresh raw requests" onClick={() => void load()}>
            <RefreshIcon />
          </button>
          <button
            type="button"
            class="copi-btn danger sm"
            disabled={entries.length === 0}
            onClick={async () => {
              await adapter.clearWebRequests?.(allTabs ? undefined : selectedTabId);
              await load();
              onNotify('Cleared raw webRequest log.');
            }}
          >
            <TrashIcon /> Clear
          </button>
        </div>
      </div>

      <NoticeBanner id="mv3-webrequest-info" onDismiss={() => onNotify('Notice hidden. Restore anytime in Tools.')}>
        MV3 <code>webRequest</code> (observer): menampilkan header mentah <code>Cookie:</code> &amp; <code>Set-Cookie:</code> (termasuk <code>HttpOnly</code>). Response body tetap dibaca dari subtab <b>HTTP</b>.
      </NoticeBanner>

      <div class={`copi-split detail-${detailMode}`}>
        <div class="copi-list-pane">
          {filtered.length === 0 ? (
            <div class="copi-empty">No matching webRequest headers captured yet. Browse or reload a tab.</div>
          ) : (
            filtered.map((e) => (
              <div
                key={e.id}
                class={`copi-row ${selected?.id === e.id ? 'selected' : ''}`}
                onClick={() => {
                  setSelectedId(e.id);
                  if (detailMode === 'min') setDetailMode('open');
                }}
              >
                <div class="copi-row-top">
                  <span class="copi-badge violet">{e.method}</span>
                  <span
                    class={`copi-badge ${
                      e.error || e.statusCode >= 400 ? 'red' : e.statusCode >= 200 && e.statusCode < 300 ? 'green' : 'amber'
                    }`}
                  >
                    {e.statusCode || (e.error ? 'ERR' : '...')}
                  </span>
                  {e.setCookieLines.length > 0 && (
                    <span class="copi-badge amber">Set-Cookie ({e.setCookieLines.length})</span>
                  )}
                  {e.cookieHeader && <span class="copi-badge sky">Cookie</span>}
                  <span class="copi-badge muted">{e.type}</span>
                  <span style={{ marginLeft: 'auto', fontSize: '10.5px', color: 'var(--md-on-surface-muted)' }}>
                    {e.durationMs}ms
                  </span>
                </div>
                <div class="copi-row-val" style={{ color: 'var(--md-on-surface-variant)' }}>{e.url}</div>
              </div>
            ))
          )}
        </div>

        <div class="copi-detail-pane">
          <DetailBar
            label={selected ? `${selected.method} ${selected.statusCode || 'ERR'} ${selected.url}` : 'Raw Header Detail'}
            mode={detailMode}
            onModeChange={setDetailMode}
            onQuickCopy={selected ? () => onCopy(buildCurlFromRawRequest(selected), 'cURL with Cookie header copied') : undefined}
            quickCopyTitle="Copy cURL with raw Cookie header"
          />
          <div class="copi-detail-content" style={selected ? { padding: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' } : undefined}>
            {selected ? (() => {
              const reqHeaders = Object.entries(selected.requestHeaders ?? {});
              const resHeaders = Object.entries(selected.responseHeaders ?? {});
              const cookiePairs = selected.cookieHeader
                ? selected.cookieHeader.split(';').map((p) => p.trim()).filter(Boolean).map((p) => {
                    const eq = p.indexOf('=');
                    return eq > 0 ? [p.slice(0, eq).trim(), p.slice(eq + 1).trim()] as const : [p, ''] as const;
                  })
                : [];
              const dotColor = selected.error || selected.statusCode >= 400 ? 'var(--md-error)' : selected.statusCode >= 300 ? 'var(--md-primary)' : 'var(--md-tertiary)';
              return (
                <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                  <div class="copi-dt-bar" role="tablist" aria-label="Raw request inspector sections">
                    <div class="copi-dt-tabs">
                      <button type="button" role="tab" aria-selected={wrTab === 'headers'} class={`copi-dt-tab ${wrTab === 'headers' ? 'active' : ''}`} onClick={() => setWrTab('headers')}>
                        Headers
                      </button>
                      <button type="button" role="tab" aria-selected={wrTab === 'cookies'} class={`copi-dt-tab ${wrTab === 'cookies' ? 'active' : ''}`} onClick={() => setWrTab('cookies')}>
                        Cookies {(cookiePairs.length + selected.setCookieLines.length) > 0 && <span class="copi-dt-count">{cookiePairs.length + selected.setCookieLines.length}</span>}
                      </button>
                    </div>
                    <div class="copi-dt-actions">
                      {selected.setCookieLines.length > 0 && (
                        <button type="button" class="copi-btn primary sm" style={{ height: '26px', padding: '0 10px' }} onClick={() => void handleImportSetCookies(selected.setCookieLines, selected.url)}>
                          Import Set-Cookie
                        </button>
                      )}
                      <M3ActionMenu
                        label="Copy"
                        icon={<CopyIcon size={12} />}
                        ariaLabel="Copy raw request options"
                        items={[
                          { id: 'url', label: 'Copy URL', onSelect: () => onCopy(selected.url, 'Request URL copied') },
                          { id: 'curl', label: 'Copy as cURL', onSelect: () => onCopy(buildCurlFromRawRequest(selected), 'cURL with Cookie header copied') },
                          { id: 'fetch', label: 'Copy as fetch()', onSelect: () => onCopy(buildFetchFromRawRequest(selected), 'fetch() snippet copied') },
                          { id: 'py', label: 'Copy as Python', onSelect: () => onCopy(buildPythonFromRawRequest(selected), 'Python requests snippet copied') },
                        ]}
                      />
                    </div>
                  </div>
                  <div class="copi-dt-scroll">
                    {selected.error && <div style={{ padding: '8px 12px 0' }}><div class="copi-diff-del">{selected.error}</div></div>}
                    {wrTab === 'headers' && (
                      <>
                        <details class="copi-dt-section" open>
                          <summary class="copi-dt-summary">
                            <span>General</span>
                            <span class="copi-dt-summary-actions">
                              <button type="button" class="copi-dt-link-btn" onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); onCopy(selected.url, 'Request URL copied'); }}>Copy URL</button>
                            </span>
                          </summary>
                          <div class="copi-dt-kv">
                            <span class="copi-dt-k">Request URL</span><span class="copi-dt-v">{selected.url}</span>
                            <span class="copi-dt-k">Request Method</span><span class="copi-dt-v">{selected.method}</span>
                            <span class="copi-dt-k">Status Code</span><span class="copi-dt-v"><span class="copi-dt-status-dot" style={{ background: dotColor }} />{selected.statusLine || selected.statusCode || 'PENDING'}</span>
                            <span class="copi-dt-k">Type</span><span class="copi-dt-v">{selected.type}</span>
                            <span class="copi-dt-k">Duration</span><span class="copi-dt-v">{selected.durationMs} ms</span>
                          </div>
                        </details>
                        <details class="copi-dt-section" open>
                          <summary class="copi-dt-summary">
                            <span>Response Headers ({resHeaders.length})</span>
                            {resHeaders.length > 0 && (
                              <span class="copi-dt-summary-actions">
                                <button type="button" class="copi-dt-link-btn" onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); onCopy(resHeaders.map(([k, v]) => `${k}: ${v}`).join('\n'), 'Response headers copied'); }}>Copy</button>
                              </span>
                            )}
                          </summary>
                          {resHeaders.length > 0 ? (
                            <div class="copi-dt-kv">{resHeaders.map(([k, v], i) => <Fragment key={`rh-${i}`}><span class="copi-dt-k">{k}</span><span class="copi-dt-v">{v}</span></Fragment>)}</div>
                          ) : <div class="copi-dt-note">No response headers captured yet.</div>}
                        </details>
                        <details class="copi-dt-section" open>
                          <summary class="copi-dt-summary">
                            <span>Request Headers ({reqHeaders.length})</span>
                            {reqHeaders.length > 0 && (
                              <span class="copi-dt-summary-actions">
                                <button type="button" class="copi-dt-link-btn" onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); onCopy(reqHeaders.map(([k, v]) => `${k}: ${v}`).join('\n'), 'Request headers copied'); }}>Copy</button>
                              </span>
                            )}
                          </summary>
                          {reqHeaders.length > 0 ? (
                            <div class="copi-dt-kv">{reqHeaders.map(([k, v], i) => <Fragment key={`qh-${i}`}><span class="copi-dt-k">{k}</span><span class="copi-dt-v">{v}</span></Fragment>)}</div>
                          ) : <div class="copi-dt-note">No request headers captured yet.</div>}
                        </details>
                      </>
                    )}
                    {wrTab === 'cookies' && (
                      <>
                        <details class="copi-dt-section" open>
                          <summary class="copi-dt-summary">
                            <span>Response Set-Cookie ({selected.setCookieLines.length})</span>
                            {selected.setCookieLines.length > 0 && (
                              <span class="copi-dt-summary-actions">
                                <button type="button" class="copi-dt-link-btn" onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); onCopy(selected.setCookieLines.map((l) => `Set-Cookie: ${l}`).join('\n'), 'Set-Cookie headers copied'); }}>Copy</button>
                              </span>
                            )}
                          </summary>
                          {selected.setCookieLines.length > 0 ? (
                            <div class="copi-dt-kv">{selected.setCookieLines.map((l, i) => <Fragment key={`sc-${i}`}><span class="copi-dt-k">Set-Cookie</span><span class="copi-dt-v">{l}</span></Fragment>)}</div>
                          ) : <div class="copi-dt-note">No Set-Cookie headers on this response.</div>}
                        </details>
                        <details class="copi-dt-section" open>
                          <summary class="copi-dt-summary">
                            <span>Request Cookies ({cookiePairs.length})</span>
                            {selected.cookieHeader && (
                              <span class="copi-dt-summary-actions">
                                <button type="button" class="copi-dt-link-btn" onClick={(ev) => { ev.preventDefault(); ev.stopPropagation(); onCopy(`Cookie: ${selected.cookieHeader}`, 'Cookie request header copied'); }}>Copy Header</button>
                              </span>
                            )}
                          </summary>
                          {cookiePairs.length > 0 ? (
                            <div class="copi-dt-kv">{cookiePairs.map(([k, v], i) => <Fragment key={`ck-${i}`}><span class="copi-dt-k">{k}</span><span class="copi-dt-v">{v}</span></Fragment>)}</div>
                          ) : <div class="copi-dt-note">No Cookie header sent with this request.</div>}
                        </details>
                      </>
                    )}
                  </div>
                </div>
              );
            })() : (
              <div class="copi-empty">Select a request to inspect raw Cookie / Set-Cookie headers.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
