import type { RawWebRequestEntry } from '../types';

const MAX_WEB_REQUESTS = 250;

let captured: RawWebRequestEntry[] = [];
let paused = false;
let installed = false;
const inflight = new Map<string, { entry: RawWebRequestEntry; startMs: number }>();

export function buildRawHeadersRecord(
  headers?: chrome.webRequest.HttpHeader[],
): { map: Record<string, string>; cookieHeader: string; setCookieLines: string[] } {
  const map: Record<string, string> = {};
  let cookieHeader = '';
  const setCookieLines: string[] = [];
  if (!Array.isArray(headers)) return { map, cookieHeader, setCookieLines };
  for (const h of headers) {
    const name = String(h.name ?? '');
    const value = h.value !== undefined ? String(h.value) : '';
    if (!name) continue;
    const low = name.toLowerCase();
    if (low === 'cookie') {
      cookieHeader = cookieHeader ? `${cookieHeader}; ${value}` : value;
      map[name] = cookieHeader;
    } else if (low === 'set-cookie') {
      setCookieLines.push(value);
      map[name] = map[name] ? `${map[name]}\n${value}` : value;
    } else {
      map[name] = map[name] ? `${map[name]}, ${value}` : value;
    }
  }
  return { map, cookieHeader, setCookieLines };
}

function filterReplayHeaders(headers: Record<string, string>): Array<[string, string]> {
  return Object.entries(headers).filter(([k]) => {
    const low = k.toLowerCase();
    return low !== 'host' && low !== 'content-length';
  });
}

export function buildCurlFromRawRequest(entry: RawWebRequestEntry): string {
  const esc = (s: string) => s.replace(/'/g, `'\\''`);
  const parts = [`curl -X ${entry.method} '${esc(entry.url)}'`];
  for (const [k, v] of filterReplayHeaders(entry.requestHeaders)) {
    parts.push(`  -H '${esc(`${k}: ${v}`)}'`);
  }
  return parts.join(' \\\n');
}

export function buildFetchFromRawRequest(entry: RawWebRequestEntry): string {
  const headers = Object.fromEntries(filterReplayHeaders(entry.requestHeaders));
  const opts = { method: entry.method, headers, credentials: 'include' };
  return `fetch(${JSON.stringify(entry.url)}, ${JSON.stringify(opts, null, 2)});`;
}

export function buildPythonFromRawRequest(entry: RawWebRequestEntry): string {
  const headers = Object.fromEntries(filterReplayHeaders(entry.requestHeaders));
  return [
    'import requests',
    '',
    `headers = ${JSON.stringify(headers, null, 2)}`,
    `response = requests.request(${JSON.stringify(entry.method)}, ${JSON.stringify(entry.url)}, headers=headers)`,
    'print(response.status_code, response.text[:500])',
  ].join('\n');
}

export function rawRequestMatchesQuery(entry: RawWebRequestEntry, rawQuery: string): boolean {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return true;
  if (
    entry.url.toLowerCase().includes(q) ||
    entry.method.toLowerCase().includes(q) ||
    String(entry.statusCode).includes(q) ||
    entry.statusLine.toLowerCase().includes(q) ||
    entry.cookieHeader.toLowerCase().includes(q) ||
    entry.setCookieLines.some((l) => l.toLowerCase().includes(q)) ||
    (entry.error ? entry.error.toLowerCase().includes(q) : false)
  ) {
    return true;
  }
  for (const [k, v] of Object.entries(entry.requestHeaders)) {
    if (k.toLowerCase().includes(q) || v.toLowerCase().includes(q)) return true;
  }
  for (const [k, v] of Object.entries(entry.responseHeaders)) {
    if (k.toLowerCase().includes(q) || v.toLowerCase().includes(q)) return true;
  }
  return false;
}

function upsertCaptured(entry: RawWebRequestEntry): void {
  const idx = captured.findIndex((item) => item.id === entry.id);
  if (idx >= 0) {
    captured[idx] = entry;
    return;
  }
  captured = [entry, ...captured].slice(0, MAX_WEB_REQUESTS);
}

function ensureInflight(details: {
  requestId: string;
  tabId: number;
  url: string;
  method: string;
  type: string;
  timeStamp: number;
}): { entry: RawWebRequestEntry; startMs: number } {
  const existing = inflight.get(details.requestId);
  if (existing) return existing;
  const created: { entry: RawWebRequestEntry; startMs: number } = {
    startMs: details.timeStamp || Date.now(),
    entry: {
      id: `wr-${details.requestId}-${Math.round(details.timeStamp || Date.now())}`,
      requestId: details.requestId,
      tabId: details.tabId,
      timestamp: Date.now(),
      method: details.method || 'GET',
      url: details.url,
      type: details.type || 'other',
      statusCode: 0,
      statusLine: '',
      durationMs: 0,
      requestHeaders: {},
      responseHeaders: {},
      cookieHeader: '',
      setCookieLines: [],
    },
  };
  inflight.set(details.requestId, created);
  return created;
}

function addHeaderListener<T>(
  event: { addListener: (cb: T, filter: chrome.webRequest.RequestFilter, extraInfoSpec?: string[]) => void },
  callback: T,
  filter: chrome.webRequest.RequestFilter,
  chromeSpecs: string[],
  fallbackSpecs: string[],
): void {
  try {
    event.addListener(callback, filter, chromeSpecs);
  } catch {
    // Firefox does not support Chromium's 'extraHeaders' option
    event.addListener(callback, filter, fallbackSpecs);
  }
}

export function installWebRequestCapture(): void {
  if (installed || typeof chrome === 'undefined' || !chrome.webRequest) return;
  installed = true;
  const filter: chrome.webRequest.RequestFilter = { urls: ['http://*/*', 'https://*/*'] };

  addHeaderListener(
    chrome.webRequest.onBeforeSendHeaders,
    (details) => {
      if (paused || details.url.startsWith('chrome-extension://')) return;
      const item = ensureInflight(details);
      const { map, cookieHeader } = buildRawHeadersRecord(details.requestHeaders);
      item.entry.requestHeaders = map;
      item.entry.cookieHeader = cookieHeader;
      upsertCaptured({ ...item.entry });
    },
    filter,
    ['requestHeaders', 'extraHeaders'],
    ['requestHeaders'],
  );

  addHeaderListener(
    chrome.webRequest.onHeadersReceived,
    (details) => {
      if (paused || details.url.startsWith('chrome-extension://')) return;
      const item = ensureInflight(details);
      const { map, setCookieLines } = buildRawHeadersRecord(details.responseHeaders);
      item.entry.responseHeaders = map;
      item.entry.setCookieLines = setCookieLines;
      item.entry.statusCode = details.statusCode || item.entry.statusCode;
      item.entry.statusLine = details.statusLine || item.entry.statusLine;
      upsertCaptured({ ...item.entry });
    },
    filter,
    ['responseHeaders', 'extraHeaders'],
    ['responseHeaders'],
  );

  chrome.webRequest.onCompleted.addListener((details) => {
    const item = inflight.get(details.requestId);
    if (!item) return;
    item.entry.statusCode = details.statusCode || item.entry.statusCode;
    item.entry.statusLine = details.statusLine || item.entry.statusLine;
    item.entry.durationMs = Math.max(0, Math.round((details.timeStamp || Date.now()) - item.startMs));
    upsertCaptured({ ...item.entry });
    inflight.delete(details.requestId);
  }, filter);

  chrome.webRequest.onErrorOccurred.addListener((details) => {
    const item = inflight.get(details.requestId);
    if (!item) return;
    item.entry.error = details.error || 'Request failed';
    item.entry.durationMs = Math.max(0, Math.round((details.timeStamp || Date.now()) - item.startMs));
    upsertCaptured({ ...item.entry });
    inflight.delete(details.requestId);
  }, filter);
}

export function getWebRequests(tabId?: number): { entries: RawWebRequestEntry[]; paused: boolean } {
  const entries = tabId !== undefined && tabId >= 0 ? captured.filter((e) => e.tabId === tabId) : captured;
  return { entries, paused };
}

export function clearWebRequests(tabId?: number): void {
  if (tabId !== undefined && tabId >= 0) {
    captured = captured.filter((e) => e.tabId !== tabId);
    return;
  }
  captured = [];
  inflight.clear();
}

export function setWebRequestPaused(nextPaused: boolean): boolean {
  paused = Boolean(nextPaused);
  return paused;
}
