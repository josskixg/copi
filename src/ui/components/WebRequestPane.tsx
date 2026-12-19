import type { JSX } from 'preact';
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
          <div class="copi-detail-content">
            {selected ? (
              <div>
                <div class="copi-card">
                  <div class="copi-card-title">
                    <span>{selected.method} {selected.statusLine || selected.statusCode || 'PENDING'}</span>
                    <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        class="copi-btn sm"
                        onClick={() => onCopy(buildCurlFromRawRequest(selected), 'cURL with Cookie header copied')}
                      >
                        <CopyIcon /> cURL
                      </button>
                      <button
                        type="button"
                        class="copi-btn sm"
                        onClick={() => onCopy(buildFetchFromRawRequest(selected), 'fetch() snippet copied')}
                      >
                        <CopyIcon /> fetch
                      </button>
                      <button
                        type="button"
                        class="copi-btn sm"
                        onClick={() => onCopy(buildPythonFromRawRequest(selected), 'Python requests snippet copied')}
                      >
                        <CopyIcon /> Python
                      </button>
                    </div>
                  </div>
                  <div style={{ fontFamily: 'var(--md-mono)', fontSize: '11.5px', overflowWrap: 'anywhere' }}>{selected.url}</div>
                  {selected.error && <div class="copi-diff-del" style={{ marginTop: '6px' }}>{selected.error}</div>}
                </div>

                {selected.setCookieLines.length > 0 && (
                  <div class="copi-card">
                    <div class="copi-card-title">
                      <span>Set-Cookie Response Headers ({selected.setCookieLines.length})</span>
                      <div style={{ display: 'flex', gap: '5px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          class="copi-btn sm"
                          onClick={() => onCopy(selected.setCookieLines.map((l) => `Set-Cookie: ${l}`).join('\n'), 'Set-Cookie headers copied')}
                        >
                          <CopyIcon /> Copy
                        </button>
                        <button
                          type="button"
                          class="copi-btn primary sm"
                          onClick={() => void handleImportSetCookies(selected.setCookieLines, selected.url)}
                        >
                          Import to Cookies
                        </button>
                      </div>
                    </div>
                    <pre class="copi-pre">{selected.setCookieLines.map((l) => `Set-Cookie: ${l}`).join('\n')}</pre>
                  </div>
                )}

                {selected.cookieHeader && (
                  <div class="copi-card">
                    <div class="copi-card-title">
                      <span>Cookie Request Header</span>
                      <button
                        type="button"
                        class="copi-btn sm"
                        onClick={() => onCopy(`Cookie: ${selected.cookieHeader}`, 'Cookie request header copied')}
                      >
                        <CopyIcon /> Copy
                      </button>
                    </div>
                    <pre class="copi-pre">{selected.cookieHeader}</pre>
                  </div>
                )}

                {Object.keys(selected.requestHeaders).length > 0 && (
                  <div class="copi-card">
                    <div class="copi-card-title"><span>All Request Headers</span></div>
                    <pre class="copi-pre">{JSON.stringify(selected.requestHeaders, null, 2)}</pre>
                  </div>
                )}

                {Object.keys(selected.responseHeaders).length > 0 && (
                  <div class="copi-card">
                    <div class="copi-card-title"><span>All Response Headers</span></div>
                    <pre class="copi-pre">{JSON.stringify(selected.responseHeaders, null, 2)}</pre>
                  </div>
                )}
              </div>
            ) : (
              <div class="copi-empty">Select a request to inspect raw Cookie / Set-Cookie headers.</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
