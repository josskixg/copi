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

export function parseRawXhrHeaders(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const line of raw.trim().split(/[\r\n]+/)) {
    const idx = line.indexOf(':');
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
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
    if (!r.enabled || !r.urlPattern.trim()) continue;
    if (r.method && r.method !== 'ALL' && r.method.toUpperCase() !== upper) continue;
    if (url.includes(r.urlPattern.trim())) return r;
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
      const text = typeof ev.data === 'string' ? ev.data : `[Binary ${ev.data?.byteLength ?? ev.data?.size ?? 0} bytes]`;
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
      const text = typeof data === 'string' ? data : `[Binary ${'byteLength' in data ? data.byteLength : data.size} bytes]`;
      recordWs({
        id: makeNetId('ws'),
        timestamp: Date.now(),
        url: wsUrl,
        direction: 'send',
        data: truncateBody(text) ?? '',
        size: text.length,
      });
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
