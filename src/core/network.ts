import type { MockRule, NetworkEntry, WebSocketFrame } from '../types';

declare const __COPI_VERSION__: string | undefined;

const MAX_NETWORK_ENTRIES = 200;
const MAX_WS_FRAMES = 200;
const MAX_BODY_CHARS = 32_768;
const MOCK_RULES_KEY = '__copi_mock_rules_v1__';

type Listener = () => void;

function makeId(prefix = 'net'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function truncateBody(text: string | null): string | null {
  if (text === null) return null;
  if (text.length <= MAX_BODY_CHARS) return text;
  return `${text.slice(0, MAX_BODY_CHARS)}\n… [truncated ${text.length - MAX_BODY_CHARS} chars]`;
}

function normalizeHeaders(headers?: HeadersInit): Record<string, string> {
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

function stringifyBody(body: unknown): string | null {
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

function parseRawXhrHeaders(raw: string): Record<string, string> {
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
        httpVersion: 'HTTP/1.1',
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
        httpVersion: 'HTTP/1.1',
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
        version: '1.2',
        creator: { name: 'Copi (Cookie Pookie)', version: typeof __COPI_VERSION__ === 'string' ? __COPI_VERSION__ : '1.1.0' },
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

export class CopiNetworkHook {
  private installed = false;
  private paused = false;
  private entries: NetworkEntry[] = [];
  private wsFrames: WebSocketFrame[] = [];
  private mockRules: MockRule[] = [];
  private listeners = new Set<Listener>();

  private origFetch: typeof window.fetch | null = null;
  private origXhrOpen: typeof XMLHttpRequest.prototype.open | null = null;
  private origXhrSetHeader: typeof XMLHttpRequest.prototype.setRequestHeader | null = null;
  private origXhrSend: typeof XMLHttpRequest.prototype.send | null = null;
  private origWebSocket: typeof window.WebSocket | null = null;

  constructor() {
    this.loadPersistedMocks();
  }

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit(): void {
    for (const fn of this.listeners) {
      try {
        fn();
      } catch {
        // ignore
      }
    }
  }

  getEntries(): NetworkEntry[] {
    return this.entries;
  }

  getWsFrames(): WebSocketFrame[] {
    return this.wsFrames;
  }

  clear(): void {
    this.entries = [];
    this.emit();
  }

  clearWs(): void {
    this.wsFrames = [];
    this.emit();
  }

  getMockRules(): MockRule[] {
    return this.mockRules;
  }

  setMockRules(rules: MockRule[]): void {
    this.mockRules = rules;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(MOCK_RULES_KEY, JSON.stringify(rules));
      }
    } catch {
      // ignore
    }
    this.emit();
  }

  addMockRule(rule: MockRule): void {
    this.setMockRules([rule, ...this.mockRules]);
  }

  removeMockRule(id: string): void {
    this.setMockRules(this.mockRules.filter((r) => r.id !== id));
  }

  toggleMockRule(id: string): void {
    this.setMockRules(this.mockRules.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r)));
  }

  private loadPersistedMocks(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(MOCK_RULES_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) this.mockRules = parsed;
    } catch {
      // ignore
    }
  }

  exportJson(): string {
    return JSON.stringify(
      {
        format: 'copi-network-log',
        exportedAt: new Date().toISOString(),
        requests: this.entries,
        websocketFrames: this.wsFrames,
      },
      null,
      2,
    );
  }

  isInstalled(): boolean {
    return this.installed;
  }

  isPaused(): boolean {
    return this.paused;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.emit();
  }

  private record(entry: NetworkEntry): void {
    if (this.paused && !entry.mocked) return;
    this.entries = [entry, ...this.entries].slice(0, MAX_NETWORK_ENTRIES);
    this.emit();
  }

  private recordWs(frame: WebSocketFrame): void {
    if (this.paused) return;
    this.wsFrames = [frame, ...this.wsFrames].slice(0, MAX_WS_FRAMES);
    this.emit();
  }

  async replay(entry: {
    method: string;
    url: string;
    requestHeaders: Record<string, string>;
    requestBody: string | null;
  }): Promise<NetworkEntry> {
    const fetchFn = this.origFetch ? this.origFetch.bind(window) : window.fetch.bind(window);
    const start = performance.now();
    const method = entry.method.toUpperCase();
    const init: RequestInit = {
      method,
      headers: entry.requestHeaders,
      credentials: 'include',
    };
    if (entry.requestBody && method !== 'GET' && method !== 'HEAD') {
      init.body = entry.requestBody;
    }

    try {
      const res = await fetchFn(entry.url, init);
      const text = await res.clone().text().catch(() => null);
      const replayed: NetworkEntry = {
        id: makeId('net'),
        timestamp: Date.now(),
        kind: 'fetch',
        method,
        url: entry.url,
        status: res.status,
        statusText: res.statusText,
        durationMs: Math.round(performance.now() - start),
        requestHeaders: { ...entry.requestHeaders },
        requestBody: entry.requestBody,
        responseHeaders: normalizeHeaders(res.headers),
        responseBody: truncateBody(text),
      };
      this.record(replayed);
      return replayed;
    } catch (err) {
      const failed: NetworkEntry = {
        id: makeId('net'),
        timestamp: Date.now(),
        kind: 'fetch',
        method,
        url: entry.url,
        status: 0,
        statusText: 'Network Error',
        durationMs: Math.round(performance.now() - start),
        requestHeaders: { ...entry.requestHeaders },
        requestBody: entry.requestBody,
        responseHeaders: {},
        responseBody: null,
        error: err instanceof Error ? err.message : String(err),
      };
      this.record(failed);
      return failed;
    }
  }

  install(): void {
    if (this.installed || typeof window === 'undefined') return;
    const self = this;

    // 1. Hook window.fetch (with Block & Mock JSON interception)
    if (typeof window.fetch === 'function') {
      const origFetch = window.fetch.bind(window);
      this.origFetch = window.fetch;

      const wrappedFetch = async function (input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
        const start = performance.now();
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.href
              : input.url;
        const method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase();
        const reqHeaders = {
          ...(input instanceof Request ? normalizeHeaders(input.headers) : {}),
          ...normalizeHeaders(init?.headers),
        };
        const reqBody =
          init?.body !== undefined
            ? stringifyBody(init.body)
            : input instanceof Request && method !== 'GET' && method !== 'HEAD'
              ? await input.clone().text().then(truncateBody).catch(() => null)
              : null;

        const mock = matchMockRule(self.mockRules, method, url);
        if (mock) {
          if (mock.action === 'block') {
            self.record({
              id: makeId('net'),
              timestamp: Date.now(),
              kind: 'fetch',
              method,
              url,
              status: 0,
              statusText: 'Blocked by Copi Rule',
              durationMs: 0,
              requestHeaders: reqHeaders,
              requestBody: reqBody,
              responseHeaders: {},
              responseBody: null,
              error: `Blocked by rule matching "${mock.urlPattern}"`,
              mocked: true,
            });
            throw new TypeError(`Failed to fetch (Blocked by Copi rule: ${mock.urlPattern})`);
          }
          const mockHeaders = {
            'Content-Type': mock.contentType || 'application/json',
            'X-Copi-Mocked': '1',
          };
          self.record({
            id: makeId('net'),
            timestamp: Date.now(),
            kind: 'fetch',
            method,
            url,
            status: mock.status || 200,
            statusText: 'Mocked (Copi)',
            durationMs: 0,
            requestHeaders: reqHeaders,
            requestBody: reqBody,
            responseHeaders: mockHeaders,
            responseBody: truncateBody(mock.responseBody),
            mocked: true,
          });
          return new Response(mock.responseBody, {
            status: mock.status || 200,
            statusText: 'OK (Mocked)',
            headers: mockHeaders,
          });
        }

        try {
          const res = await origFetch(input, init);
          const cloned = res.clone();
          const durationMs = Math.round(performance.now() - start);
          const resHeaders = normalizeHeaders(res.headers);

          cloned
            .text()
            .then((text) => {
              self.record({
                id: makeId('net'),
                timestamp: Date.now(),
                kind: 'fetch',
                method,
                url,
                status: res.status,
                statusText: res.statusText,
                durationMs,
                requestHeaders: reqHeaders,
                requestBody: reqBody,
                responseHeaders: resHeaders,
                responseBody: truncateBody(text),
              });
            })
            .catch(() => {
              self.record({
                id: makeId('net'),
                timestamp: Date.now(),
                kind: 'fetch',
                method,
                url,
                status: res.status,
                statusText: res.statusText,
                durationMs,
                requestHeaders: reqHeaders,
                requestBody: reqBody,
                responseHeaders: resHeaders,
                responseBody: '[Unreadable response body]',
              });
            });

          return res;
        } catch (err) {
          self.record({
            id: makeId('net'),
            timestamp: Date.now(),
            kind: 'fetch',
            method,
            url,
            status: 0,
            statusText: 'Failed',
            durationMs: Math.round(performance.now() - start),
            requestHeaders: reqHeaders,
            requestBody: reqBody,
            responseHeaders: {},
            responseBody: null,
            error: err instanceof Error ? err.message : String(err),
          });
          throw err;
        }
      };
      window.fetch = Object.assign(wrappedFetch, window.fetch) as typeof window.fetch;
    }

    // 2. Hook XMLHttpRequest
    if (typeof XMLHttpRequest !== 'undefined') {
      const origOpen = XMLHttpRequest.prototype.open;
      const origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
      const origSend = XMLHttpRequest.prototype.send;
      this.origXhrOpen = origOpen;
      this.origXhrSetHeader = origSetHeader;
      this.origXhrSend = origSend;

      const metaMap = new WeakMap<
        XMLHttpRequest,
        { method: string; url: string; headers: Record<string, string>; start: number; body: string | null }
      >();

      XMLHttpRequest.prototype.open = function (
        method: string,
        url: string | URL,
        async: boolean = true,
        username?: string | null,
        password?: string | null,
      ) {
        metaMap.set(this, {
          method: method.toUpperCase(),
          url: String(url),
          headers: {},
          start: performance.now(),
          body: null,
        });
        return origOpen.call(this, method, url, Boolean(async), username ?? null, password ?? null);
      };

      XMLHttpRequest.prototype.setRequestHeader = function (name: string, value: string) {
        const meta = metaMap.get(this);
        if (meta) meta.headers[name] = value;
        return origSetHeader.call(this, name, value);
      };

      XMLHttpRequest.prototype.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
        const meta = metaMap.get(this);
        if (meta) {
          const mock = matchMockRule(self.mockRules, meta.method, meta.url);
          if (mock) {
            const reqBody = stringifyBody(body);
            if (mock.action === 'block') {
              self.record({
                id: makeId('net'),
                timestamp: Date.now(),
                kind: 'xhr',
                method: meta.method,
                url: meta.url,
                status: 0,
                statusText: 'Blocked by Copi Rule',
                durationMs: 0,
                requestHeaders: { ...meta.headers },
                requestBody: reqBody,
                responseHeaders: {},
                responseBody: null,
                error: `Blocked by rule matching "${mock.urlPattern}"`,
                mocked: true,
              });
              setTimeout(() => {
                this.dispatchEvent(new Event('error'));
                this.dispatchEvent(new Event('loadend'));
              }, 0);
              return;
            }
            const mockStatus = mock.status || 200;
            const mockType = mock.contentType || 'application/json';
            const mockHeaders = { 'Content-Type': mockType, 'X-Copi-Mocked': '1' };
            self.record({
              id: makeId('net'),
              timestamp: Date.now(),
              kind: 'xhr',
              method: meta.method,
              url: meta.url,
              status: mockStatus,
              statusText: 'Mocked (Copi)',
              durationMs: 0,
              requestHeaders: { ...meta.headers },
              requestBody: reqBody,
              responseHeaders: mockHeaders,
              responseBody: truncateBody(mock.responseBody),
              mocked: true,
            });
            setTimeout(() => {
              Object.defineProperty(this, 'readyState', { configurable: true, value: 4 });
              Object.defineProperty(this, 'status', { configurable: true, value: mockStatus });
              Object.defineProperty(this, 'statusText', { configurable: true, value: 'OK (Mocked)' });
              Object.defineProperty(this, 'responseText', { configurable: true, value: mock.responseBody });
              Object.defineProperty(this, 'response', { configurable: true, value: mock.responseBody });
              Object.defineProperty(this, 'getAllResponseHeaders', {
                configurable: true,
                value: () => `content-type: ${mockType}\r\nx-copi-mocked: 1\r\n`,
              });
              this.dispatchEvent(new Event('readystatechange'));
              this.dispatchEvent(new Event('load'));
              this.dispatchEvent(new Event('loadend'));
            }, 0);
            return;
          }

          meta.start = performance.now();
          meta.body = stringifyBody(body);
          this.addEventListener('loadend', () => {
            let resBody: string | null = null;
            try {
              if (!this.responseType || this.responseType === 'text') {
                resBody = truncateBody(this.responseText);
              } else {
                resBody = `[${this.responseType} response]`;
              }
            } catch {
              resBody = '[Unreadable response]';
            }
            self.record({
              id: makeId('net'),
              timestamp: Date.now(),
              kind: 'xhr',
              method: meta.method,
              url: meta.url,
              status: this.status,
              statusText: this.statusText,
              durationMs: Math.round(performance.now() - meta.start),
              requestHeaders: { ...meta.headers },
              requestBody: meta.body,
              responseHeaders: parseRawXhrHeaders(this.getAllResponseHeaders()),
              responseBody: resBody,
            });
          });
        }
        return origSend.call(this, body);
      };
    }

    // 3. Hook WebSocket frame logger
    if (typeof window.WebSocket === 'function') {
      const OrigWS = window.WebSocket;
      this.origWebSocket = OrigWS;

      const PatchedWS = function (url: string | URL, protocols?: string | string[]) {
        const ws = protocols !== undefined ? new OrigWS(url, protocols) : new OrigWS(url);
        const wsUrl = String(url);

        ws.addEventListener('open', () => {
          self.recordWs({
            id: makeId('ws'),
            timestamp: Date.now(),
            url: wsUrl,
            direction: 'open',
            data: '[Connection opened]',
            size: 0,
          });
        });
        ws.addEventListener('message', (ev: MessageEvent) => {
          const text = typeof ev.data === 'string' ? ev.data : `[Binary ${ev.data?.byteLength ?? ev.data?.size ?? 0} bytes]`;
          self.recordWs({
            id: makeId('ws'),
            timestamp: Date.now(),
            url: wsUrl,
            direction: 'receive',
            data: truncateBody(text) ?? '',
            size: text.length,
          });
        });
        ws.addEventListener('close', (ev: CloseEvent) => {
          self.recordWs({
            id: makeId('ws'),
            timestamp: Date.now(),
            url: wsUrl,
            direction: 'close',
            data: `[Closed code=${ev.code}${ev.reason ? ` reason=${ev.reason}` : ''}]`,
            size: 0,
          });
        });
        ws.addEventListener('error', () => {
          self.recordWs({
            id: makeId('ws'),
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
          self.recordWs({
            id: makeId('ws'),
            timestamp: Date.now(),
            url: wsUrl,
            direction: 'send',
            data: truncateBody(text) ?? '',
            size: text.length,
          });
          return origSend(data);
        };

        return ws;
      } as unknown as typeof window.WebSocket;

      Object.setPrototypeOf(PatchedWS, OrigWS);
      PatchedWS.prototype = OrigWS.prototype;
      Object.defineProperty(PatchedWS, 'CONNECTING', { value: OrigWS.CONNECTING });
      Object.defineProperty(PatchedWS, 'OPEN', { value: OrigWS.OPEN });
      Object.defineProperty(PatchedWS, 'CLOSING', { value: OrigWS.CLOSING });
      Object.defineProperty(PatchedWS, 'CLOSED', { value: OrigWS.CLOSED });
      window.WebSocket = PatchedWS;
    }

    this.installed = true;
    this.emit();
  }

  uninstall(): void {
    if (!this.installed) return;
    if (this.origFetch) window.fetch = this.origFetch;
    if (this.origXhrOpen) XMLHttpRequest.prototype.open = this.origXhrOpen;
    if (this.origXhrSetHeader) XMLHttpRequest.prototype.setRequestHeader = this.origXhrSetHeader;
    if (this.origXhrSend) XMLHttpRequest.prototype.send = this.origXhrSend;
    if (this.origWebSocket) window.WebSocket = this.origWebSocket;
    this.installed = false;
    this.emit();
  }
}

export const sharedNetworkHook = new CopiNetworkHook();
