import type { MockRule, NetworkEntry, WebSocketFrame } from '../types';
import { COPI_VERSION, HAR_HTTP_VERSION, HAR_SPEC_VERSION } from '../version';

const MAX_BODY_CHARS = 32_768;

export function makeNetId(prefix = 'net'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function truncateBody(text: string | null): string | null {
  if (text === null) return null;
  if (text.length <= MAX_BODY_CHARS) return text;
  return `${text.slice(0, MAX_BODY_CHARS)}\n… [truncated ${text.length - MAX_BODY_CHARS} chars]`;
}

export function normalizeHeaders(headers?: HeadersInit): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headers) return out;
  if (headers instanceof Headers) {
    headers.forEach((v, k) => {
      out[k] = v;
    });
  } else if (Array.isArray(headers)) {
    for (const [k, v] of headers) {
      out[k] = v;
    }
  } else {
    for (const [k, v] of Object.entries(headers)) {
      out[k] = String(v);
    }
  }
  return out;
}

export function stringifyBody(body: unknown): string | null {
  if (body === undefined || body === null) return null;
  if (typeof body === 'string') return truncateBody(body);
  if (body instanceof URLSearchParams) return truncateBody(body.toString());
  if (body instanceof FormData) {
    const items: string[] = [];
    body.forEach((v, k) => {
      items.push(`${k}=${typeof v === 'string' ? v : `[File ${v.name}]`}`);
    });
    return truncateBody(items.join('&'));
  }
  if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) {
    return `[Binary ${body.byteLength} bytes]`;
  }
  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    return `[Blob ${body.type || 'application/octet-stream'} ${body.size} bytes]`;
  }
  try {
    return truncateBody(JSON.stringify(body));
  } catch {
    return String(body);
  }
}

export function parseRawXhrHeaders(raw: string | null | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const line of String(raw).trim().split(/[\r\n]+/)) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}

const FORBIDDEN_REPLAY_HEADERS = new Set([
  'host', 'cookie', 'origin', 'referer', 'content-length', 'user-agent',
  'accept-encoding', 'connection', 'keep-alive', 'te', 'trailer', 'transfer-encoding', 'upgrade',
]);

export function sanitizeReplayHeaders(headers: Record<string, string>): Record<string, string> {
  const clean: Record<string, string> = {};
  for (const [k, v] of Object.entries(headers)) {
    const low = k.trim().toLowerCase();
    if (!low || FORBIDDEN_REPLAY_HEADERS.has(low) || low.startsWith('sec-') || low.startsWith('proxy-')) continue;
    clean[k] = v;
  }
  return clean;
}

export function shouldSkipResponseBody(res: Response): string | null {
  if (res.type === 'opaque') return '[Opaque cross-origin response]';
  if (res.type === 'opaqueredirect') return '[Opaque redirect response]';
  if (res.status === 204 || res.status === 205 || res.status === 304) return null;
  const ct = (res.headers.get('content-type') ?? '').toLowerCase();
  if (/text\/event-stream|video\/|audio\/|image\/|font\/|application\/octet-stream|application\/pdf/.test(ct)) {
    return `[Skipped ${ct.split(';')[0] || 'binary'} stream]`;
  }
  const len = Number(res.headers.get('content-length') ?? '0');
  if (Number.isFinite(len) && len > 1_048_576) {
    return `[Skipped large body: ${Math.round(len / 1024)} KB]`;
  }
  return '';
}

export function resolveFetchUrl(input: unknown): string {
  try {
    if (typeof input === 'string') return input;
    if (input instanceof URL) return input.href;
    if (input && typeof input === 'object' && 'url' in input) {
      return String((input as { url?: unknown }).url ?? '');
    }
    return String(input ?? '');
  } catch {
    return '[unreadable-url]';
  }
}

export function buildPythonFromNetwork(entry: NetworkEntry): string {
  const lines = ['import requests', ''];
  if (Object.keys(entry.requestHeaders).length > 0) {
    lines.push(`headers = ${JSON.stringify(entry.requestHeaders, null, 2)}`);
  }
  const args = [JSON.stringify(entry.url)];
  if (Object.keys(entry.requestHeaders).length > 0) args.push('headers=headers');
  if (entry.requestBody && entry.method !== 'GET' && entry.method !== 'HEAD') {
    args.push(`data=${JSON.stringify(entry.requestBody)}`);
  }
  lines.push(`resp = requests.request(${JSON.stringify(entry.method)}, ${args.join(', ')})`);
  lines.push('print(resp.status_code, resp.text[:500])');
  return lines.join('\n');
}

export function buildCurlFromNetwork(entry: NetworkEntry): string {
  const esc = (s: string) => s.replace(/'/g, `'\\''`);
  const parts: string[] = [`curl -X ${entry.method} '${esc(entry.url)}'`];
  for (const [k, v] of Object.entries(entry.requestHeaders)) {
    parts.push(`  -H '${esc(`${k}: ${v}`)}'`);
  }
  if (entry.requestBody) {
    parts.push(`  --data-raw '${esc(entry.requestBody)}'`);
  }
  return parts.join(' \\\n');
}

export function buildFetchFromNetwork(entry: NetworkEntry): string {
  const opts: Record<string, unknown> = {
    method: entry.method,
    credentials: 'include',
  };
  if (Object.keys(entry.requestHeaders).length > 0) {
    opts.headers = entry.requestHeaders;
  }
  if (entry.requestBody && entry.method !== 'GET' && entry.method !== 'HEAD') {
    opts.body = entry.requestBody;
  }
  return `fetch(${JSON.stringify(entry.url)}, ${JSON.stringify(opts, null, 2)}).then(r => r.text()).then(console.log);`;
}

export function buildHarLog(entries: NetworkEntry[], pageUrl?: string): string {
  const toPairs = (rec: Record<string, string>) =>
    Object.entries(rec).map(([name, value]) => ({ name, value }));

  const harEntries = entries.map((e) => {
    const contentType =
      e.responseHeaders['content-type'] ?? e.responseHeaders['Content-Type'] ?? 'text/plain';
    const reqContentType =
      e.requestHeaders['content-type'] ?? e.requestHeaders['Content-Type'] ?? 'text/plain';
    let queryString: Array<{ name: string; value: string }> = [];
    try {
      const u = new URL(e.url, pageUrl || 'http://localhost');
      queryString = Array.from(u.searchParams.entries()).map(([name, value]) => ({ name, value }));
    } catch {
      queryString = [];
    }
    const bodyText = e.responseBody ?? '';
    return {
      startedDateTime: new Date(e.timestamp).toISOString(),
      time: Math.max(0, e.durationMs),
      request: {
        method: e.method,
        url: e.url,
        httpVersion: HAR_HTTP_VERSION,
        headers: toPairs(e.requestHeaders),
        queryString,
        headersSize: -1,
        bodySize: e.requestBody ? e.requestBody.length : 0,
        ...(e.requestBody
          ? { postData: { mimeType: reqContentType, text: e.requestBody } }
          : {}),
      },
      response: {
        status: e.status,
        statusText: e.statusText || '',
        httpVersion: HAR_HTTP_VERSION,
        headers: toPairs(e.responseHeaders),
        content: {
          size: bodyText.length,
          mimeType: contentType,
          text: bodyText,
        },
        redirectURL: '',
        headersSize: -1,
        bodySize: bodyText.length,
      },
      cache: {},
      timings: {
        send: 0,
        wait: Math.max(0, e.durationMs),
        receive: 0,
      },
      comment: e.mocked ? 'Mocked/Blocked by Copi' : e.error ?? '',
    };
  });

  return JSON.stringify(
    {
      log: {
        version: HAR_SPEC_VERSION,
        creator: { name: 'Copi (Cookie Pookie)', version: COPI_VERSION },
        ...(pageUrl
          ? {
              pages: [
                {
                  startedDateTime: new Date().toISOString(),
                  id: 'page_1',
                  title: pageUrl,
                  pageTimings: { onContentLoad: -1, onLoad: -1 },
                },
              ],
            }
          : {}),
        entries: harEntries,
      },
    },
    null,
    2,
  );
}

export function matchMockRule(rules: MockRule[], method: string, url: string): MockRule | null {
  const upper = method.toUpperCase();
  for (const r of rules) {
    const pattern = r.urlPattern.trim();
    if (!r.enabled || !pattern) continue;
    if (r.method && r.method !== 'ALL' && r.method.toUpperCase() !== upper) continue;
    if (r.isRegex) {
      try {
        if (new RegExp(pattern, 'i').test(url)) return r;
      } catch {
        // Invalid user regex never crashes host page fetch
      }
      continue;
    }
    if (url.includes(pattern)) return r;
  }
  return null;
}

export function buildInterceptedEntry(
  kind: 'fetch' | 'xhr',
  method: string,
  url: string,
  requestHeaders: Record<string, string>,
  requestBody: string | null,
  mock: MockRule,
): NetworkEntry {
  if (mock.action === 'block') {
    return {
      id: makeNetId('net'),
      timestamp: Date.now(),
      kind,
      method,
      url,
      status: 0,
      statusText: 'Blocked by Copi Rule',
      durationMs: 0,
      requestHeaders,
      requestBody,
      responseHeaders: {},
      responseBody: null,
      error: `Blocked by rule matching "${mock.urlPattern}"`,
      mocked: true,
    };
  }
  const mockHeaders = {
    'Content-Type': mock.contentType || 'application/json',
    'X-Copi-Mocked': '1',
  };
  return {
    id: makeNetId('net'),
    timestamp: Date.now(),
    kind,
    method,
    url,
    status: mock.status || 200,
    statusText: 'Mocked (Copi)',
    durationMs: 0,
    requestHeaders,
    requestBody,
    responseHeaders: mockHeaders,
    responseBody: truncateBody(mock.responseBody),
    mocked: true,
  };
}

export function createPatchedWebSocket(
  OrigWS: typeof WebSocket,
  recordWs: (frame: WebSocketFrame) => void,
): typeof WebSocket {
  const PatchedWS = function (url: string | URL, protocols?: string | string[]) {
    const ws = protocols !== undefined ? new OrigWS(url, protocols) : new OrigWS(url);
    const wsUrl = String(url);

    ws.addEventListener('open', () => {
      recordWs({
        id: makeNetId('ws'),
        timestamp: Date.now(),
        url: wsUrl,
        direction: 'open',
        data: '[Connection opened]',
        size: 0,
      });
    });
    ws.addEventListener('message', (ev: MessageEvent) => {
      const d = ev.data;
      const text = typeof d === 'string'
        ? d
        : d && typeof d === 'object'
          ? `[Binary ${(d as { byteLength?: number; size?: number }).byteLength ?? (d as { size?: number }).size ?? 0} bytes]`
          : String(d ?? '');
      recordWs({
        id: makeNetId('ws'),
        timestamp: Date.now(),
        url: wsUrl,
        direction: 'receive',
        data: truncateBody(text) ?? '',
        size: text.length,
      });
    });
    ws.addEventListener('close', (ev: CloseEvent) => {
      recordWs({
        id: makeNetId('ws'),
        timestamp: Date.now(),
        url: wsUrl,
        direction: 'close',
        data: `[Closed code=${ev.code}${ev.reason ? ` reason=${ev.reason}` : ''}]`,
        size: 0,
      });
    });
    ws.addEventListener('error', () => {
      recordWs({
        id: makeNetId('ws'),
        timestamp: Date.now(),
        url: wsUrl,
        direction: 'error',
        data: '[WebSocket error]',
        size: 0,
      });
    });

    const origSend = ws.send.bind(ws);
    ws.send = (data: string | ArrayBufferLike | Blob | ArrayBufferView) => {
      try {
        const text = typeof data === 'string'
          ? data
          : data && typeof data === 'object' && 'byteLength' in data
            ? `[Binary ${data.byteLength} bytes]`
            : data && typeof data === 'object' && 'size' in data
              ? `[Binary ${(data as Blob).size} bytes]`
              : String(data ?? '');
        recordWs({
          id: makeNetId('ws'),
          timestamp: Date.now(),
          url: wsUrl,
          direction: 'send',
          data: truncateBody(text) ?? '',
          size: text.length,
        });
      } catch {
        // Never break host WebSocket.send
      }
      return origSend(data);
    };

    return ws;
  } as unknown as typeof WebSocket;

  Object.setPrototypeOf(PatchedWS, OrigWS);
  PatchedWS.prototype = OrigWS.prototype;
  Object.defineProperty(PatchedWS, 'CONNECTING', { value: OrigWS.CONNECTING });
  Object.defineProperty(PatchedWS, 'OPEN', { value: OrigWS.OPEN });
  Object.defineProperty(PatchedWS, 'CLOSING', { value: OrigWS.CLOSING });
  Object.defineProperty(PatchedWS, 'CLOSED', { value: OrigWS.CLOSED });
  return PatchedWS;
}

export function dispatchMockedXhr(
  xhr: XMLHttpRequest,
  mock: MockRule,
  mockStatus: number,
): void {
  if (mock.action === 'block') {
    setTimeout(() => {
      xhr.dispatchEvent(new Event('error'));
      xhr.dispatchEvent(new Event('loadend'));
    }, 0);
    return;
  }
  const mockType = mock.contentType || 'application/json';
  setTimeout(() => {
    Object.defineProperty(xhr, 'readyState', { configurable: true, value: 4 });
    Object.defineProperty(xhr, 'status', { configurable: true, value: mockStatus });
    Object.defineProperty(xhr, 'statusText', { configurable: true, value: 'OK (Mocked)' });
    Object.defineProperty(xhr, 'responseText', { configurable: true, value: mock.responseBody });
    Object.defineProperty(xhr, 'response', { configurable: true, value: mock.responseBody });
    Object.defineProperty(xhr, 'getAllResponseHeaders', {
      configurable: true,
      value: () => `content-type: ${mockType}\r\nx-copi-mocked: 1\r\n`,
    });
    xhr.dispatchEvent(new Event('readystatechange'));
    xhr.dispatchEvent(new Event('load'));
    xhr.dispatchEvent(new Event('loadend'));
  }, 0);
}

export function createPatchedSendBeacon(
  origBeacon: typeof navigator.sendBeacon,
  record: (entry: NetworkEntry) => void,
): typeof navigator.sendBeacon {
  const bound = origBeacon.bind(navigator);
  return (url: string | URL, data?: BodyInit | null): boolean => {
    const ok = bound(url, data);
    try {
      record({
        id: makeNetId('net'),
        timestamp: Date.now(),
        kind: 'beacon',
        method: 'POST',
        url: resolveFetchUrl(url),
        status: ok ? 200 : 0,
        statusText: ok ? 'Queued (Beacon)' : 'Rejected (Beacon)',
        durationMs: 0,
        requestHeaders: {},
        requestBody: stringifyBody(data),
        responseHeaders: {},
        responseBody: null,
        error: ok ? undefined : 'Browser refused to queue beacon payload.',
      });
    } catch {
      // ignore logging error
    }
    return ok;
  };
}
