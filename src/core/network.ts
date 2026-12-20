import type { MockRule, NetworkEntry, WebSocketFrame } from '../types';
import {
  buildCurlFromNetwork,
  buildFetchFromNetwork,
  buildHarLog,
  buildInterceptedEntry,
  buildPythonFromNetwork,
  createPatchedSendBeacon,
  createPatchedWebSocket,
  dispatchMockedXhr,
  makeNetId as makeId,
  matchMockRule,
  normalizeHeaders,
  parseRawXhrHeaders,
  resolveFetchUrl,
  sanitizeReplayHeaders,
  shouldSkipResponseBody,
  stringifyBody,
  truncateBody,
} from './network-utils';

export { buildCurlFromNetwork, buildFetchFromNetwork, buildHarLog, buildPythonFromNetwork, matchMockRule };

const MAX_NETWORK_ENTRIES = 250;
const MAX_WS_FRAMES = 250;
const MOCK_RULES_KEY = '__copi_mock_rules_v1__';

type Listener = () => void;

function isSameOriginUrl(rawUrl: string): boolean {
  try {
    return new URL(rawUrl, typeof location !== 'undefined' ? location.href : 'http://localhost').origin === location.origin;
  } catch {
    return false;
  }
}

export class CopiNetworkHook {
  private installed = false;
  private paused = false;
  private entries: NetworkEntry[] = [];
  private wsFrames: WebSocketFrame[] = [];
  private mockRules: MockRule[] = [];
  private listeners = new Set<Listener>();
  private clearGen = 0;

  private origFetch: typeof window.fetch | null = null;
  private origXhrOpen: typeof XMLHttpRequest.prototype.open | null = null;
  private origXhrSetHeader: typeof XMLHttpRequest.prototype.setRequestHeader | null = null;
  private origXhrSend: typeof XMLHttpRequest.prototype.send | null = null;
  private origWebSocket: typeof window.WebSocket | null = null;
  private origSendBeacon: typeof navigator.sendBeacon | null = null;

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
        // ignore listener failure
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
    this.clearGen++;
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
      // ignore quota/restricted storage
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

  private upsert(entry: NetworkEntry): void {
    if (this.paused && !entry.mocked) return;
    const idx = this.entries.findIndex((item) => item.id === entry.id);
    if (idx >= 0) {
      const next = [...this.entries];
      next[idx] = entry;
      this.entries = next;
    } else {
      this.entries = [entry, ...this.entries].slice(0, MAX_NETWORK_ENTRIES);
    }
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
    credentials?: RequestCredentials;
  }): Promise<NetworkEntry> {
    const fetchFn = this.origFetch ? this.origFetch.bind(window) : window.fetch.bind(window);
    const start = performance.now();
    const method = entry.method.toUpperCase();
    const headers = sanitizeReplayHeaders(entry.requestHeaders);
    const creds: RequestCredentials = entry.credentials ?? (isSameOriginUrl(entry.url) ? 'include' : 'same-origin');
    const init: RequestInit = { method, headers, credentials: creds };
    if (entry.requestBody && method !== 'GET' && method !== 'HEAD') {
      init.body = entry.requestBody;
    }

    try {
      const res = await fetchFn(entry.url, init);
      const skipMsg = shouldSkipResponseBody(res);
      const bodyText = skipMsg === '' ? await res.clone().text().then(truncateBody).catch(() => '[Unreadable body]') : skipMsg;
      const replayed: NetworkEntry = {
        id: makeId('net'),
        timestamp: Date.now(),
        kind: 'fetch',
        method,
        url: entry.url,
        status: res.status,
        statusText: res.statusText,
        durationMs: Math.round(performance.now() - start),
        requestHeaders: headers,
        requestBody: entry.requestBody,
        responseHeaders: normalizeHeaders(res.headers),
        responseBody: bodyText,
        opaque: res.type === 'opaque' || res.type === 'opaqueredirect',
        credentials: creds,
      };
      this.record(replayed);
      return replayed;
    } catch (err) {
      const aborted = err instanceof DOMException && err.name === 'AbortError';
      const failed: NetworkEntry = {
        id: makeId('net'),
        timestamp: Date.now(),
        kind: 'fetch',
        method,
        url: entry.url,
        status: 0,
        statusText: aborted ? 'Aborted' : 'Network Error',
        durationMs: Math.round(performance.now() - start),
        requestHeaders: headers,
        requestBody: entry.requestBody,
        responseHeaders: {},
        responseBody: null,
        error: err instanceof Error ? err.message : String(err),
        aborted,
        credentials: creds,
      };
      this.record(failed);
      return failed;
    }
  }

  install(): void {
    if (this.installed || typeof window === 'undefined') return;
    const self = this;

    // 1. Hook window.fetch without ever breaking host requests on observer errors
    if (typeof window.fetch === 'function') {
      const origFetch = window.fetch.bind(window);
      this.origFetch = window.fetch;

      const wrappedFetch = async function (input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
        let url = '';
        let method = 'GET';
        let reqHeaders: Record<string, string> = {};
        let reqBody: string | null = null;
        let credentials: RequestCredentials | undefined;
        let mock: MockRule | null = null;

        try {
          url = resolveFetchUrl(input);
          const isReq = typeof Request !== 'undefined' && input instanceof Request;
          method = (init?.method ?? (isReq ? input.method : 'GET')).toUpperCase();
          credentials = init?.credentials ?? (isReq ? input.credentials : undefined);
          reqHeaders = {
            ...(isReq ? normalizeHeaders(input.headers) : {}),
            ...normalizeHeaders(init?.headers),
          };
          if (init?.body !== undefined) {
            reqBody = stringifyBody(init.body);
          } else if (isReq && method !== 'GET' && method !== 'HEAD' && !input.bodyUsed) {
            reqBody = await input.clone().text().then(truncateBody).catch(() => '[Body unavailable]');
          }
          mock = matchMockRule(self.mockRules, method, url);
        } catch {
          // Never fail host fetch if metadata extraction throws
        }

        if (mock) {
          const entry = buildInterceptedEntry('fetch', method, url, reqHeaders, reqBody, mock);
          self.record(entry);
          if (mock.action === 'block') {
            throw new TypeError(`Failed to fetch (Blocked by Copi rule: ${mock.urlPattern})`);
          }
          return new Response(mock.responseBody, {
            status: entry.status,
            statusText: 'OK (Mocked)',
            headers: entry.responseHeaders,
          });
        }

        const start = performance.now();
        let res: Response;
        try {
          res = await origFetch(input, init);
        } catch (err) {
          try {
            const aborted = err instanceof DOMException && err.name === 'AbortError';
            self.record({
              id: makeId('net'),
              timestamp: Date.now(),
              kind: 'fetch',
              method,
              url,
              status: 0,
              statusText: aborted ? 'Aborted' : 'Failed',
              durationMs: Math.round(performance.now() - start),
              requestHeaders: reqHeaders,
              requestBody: reqBody,
              responseHeaders: {},
              responseBody: null,
              error: err instanceof Error ? err.message : String(err),
              aborted,
              credentials,
            });
          } catch {
            // ignore logging failure
          }
          throw err;
        }

        // Capture response strictly outside origFetch try/catch so cloning/streaming errors never reject host fetch
        try {
          const durationMs = Math.round(performance.now() - start);
          const resHeaders = normalizeHeaders(res.headers);
          const isOpaque = res.type === 'opaque' || res.type === 'opaqueredirect';
          const skipMsg = shouldSkipResponseBody(res);
          const baseEntry: NetworkEntry = {
            id: makeId('net'),
            timestamp: Date.now(),
            kind: 'fetch',
            method,
            url,
            status: res.status,
            statusText: isOpaque ? 'Opaque (CORS no-cors)' : res.statusText,
            durationMs,
            requestHeaders: reqHeaders,
            requestBody: reqBody,
            responseHeaders: resHeaders,
            responseBody: skipMsg === '' ? null : skipMsg,
            opaque: isOpaque,
            credentials,
          };

          // Emit immediately so General/URL/Headers/Payload appear even if body is slow or streaming
          const gen = self.clearGen;
          self.upsert(baseEntry);
          if (skipMsg === '' && !res.bodyUsed) {
            res.clone().text()
              .then((text) => { if (gen === self.clearGen) self.upsert({ ...baseEntry, responseBody: truncateBody(text) }); })
              .catch(() => { if (gen === self.clearGen) self.upsert({ ...baseEntry, responseBody: '[Unreadable response body]' }); });
          }
        } catch {
          // Never fail or alter the resolved Response
        }
        return res;
      };
      window.fetch = Object.assign(wrappedFetch, window.fetch) as typeof window.fetch;
    }

    // 2. Hook XMLHttpRequest safely
    if (typeof XMLHttpRequest !== 'undefined') {
      const origOpen = XMLHttpRequest.prototype.open;
      const origSetHeader = XMLHttpRequest.prototype.setRequestHeader;
      const origSend = XMLHttpRequest.prototype.send;
      this.origXhrOpen = origOpen;
      this.origXhrSetHeader = origSetHeader;
      this.origXhrSend = origSend;

      const metaMap = new WeakMap<
        XMLHttpRequest,
        { method: string; url: string; headers: Record<string, string>; start: number; body: string | null; aborted: boolean }
      >();

      XMLHttpRequest.prototype.open = function (
        method: string,
        url: string | URL,
        async: boolean = true,
        username?: string | null,
        password?: string | null,
      ) {
        metaMap.set(this, {
          method: String(method || 'GET').toUpperCase(),
          url: resolveFetchUrl(url),
          headers: {},
          start: performance.now(),
          body: null,
          aborted: false,
        });
        return origOpen.call(this, method, url, Boolean(async), username ?? null, password ?? null);
      };

      XMLHttpRequest.prototype.setRequestHeader = function (name: string, value: string) {
        const meta = metaMap.get(this);
        if (meta) {
          const prev = meta.headers[name];
          meta.headers[name] = prev ? `${prev}, ${value}` : String(value);
        }
        return origSetHeader.call(this, name, value);
      };

      XMLHttpRequest.prototype.send = function (body?: Document | XMLHttpRequestBodyInit | null) {
        const meta = metaMap.get(this);
        if (meta) {
          const mock = matchMockRule(self.mockRules, meta.method, meta.url);
          if (mock) {
            const entry = buildInterceptedEntry('xhr', meta.method, meta.url, { ...meta.headers }, stringifyBody(body), mock);
            self.record(entry);
            dispatchMockedXhr(this, mock, entry.status);
            return;
          }

          meta.start = performance.now();
          meta.body = stringifyBody(body);
          this.addEventListener('abort', () => {
            meta.aborted = true;
          }, { once: true });
          this.addEventListener('loadend', () => {
            try {
              let resBody: string | null = null;
              try {
                if (!this.responseType || this.responseType === 'text') {
                  resBody = truncateBody(this.responseText);
                } else if (this.responseType === 'json') {
                  resBody = this.response === null || this.response === undefined
                    ? null
                    : truncateBody(JSON.stringify(this.response, null, 2));
                } else if (this.responseType === 'document') {
                  const xml = this.response?.documentElement?.outerHTML;
                  resBody = xml ? truncateBody(xml) : '[document response]';
                } else {
                  resBody = `[${this.responseType} response]`;
                }
              } catch {
                resBody = '[Unreadable response]';
              }
              const rawHeaders = typeof this.getAllResponseHeaders === 'function' ? this.getAllResponseHeaders() : '';
              self.record({
                id: makeId('net'),
                timestamp: Date.now(),
                kind: 'xhr',
                method: meta.method,
                url: meta.url,
                status: this.status,
                statusText: meta.aborted ? 'Aborted' : this.statusText || (this.status === 0 ? 'Network / CORS Error' : ''),
                durationMs: Math.round(performance.now() - meta.start),
                requestHeaders: { ...meta.headers },
                requestBody: meta.body,
                responseHeaders: parseRawXhrHeaders(rawHeaders),
                responseBody: resBody,
                aborted: meta.aborted,
                error: this.status === 0 && !meta.aborted ? 'Request failed (blocked, offline, or CORS rejected).' : undefined,
              });
            } catch {
              // Never break host XHR loadend listeners
            }
          }, { once: true });
        }
        return origSend.call(this, body);
      };
    }

    // 3. Hook WebSocket frame logger safely
    if (typeof window.WebSocket === 'function') {
      this.origWebSocket = window.WebSocket;
      window.WebSocket = createPatchedWebSocket(this.origWebSocket, (frame) => self.recordWs(frame));
    }

    // 4. Hook navigator.sendBeacon (analytics / logout beacons)
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      this.origSendBeacon = navigator.sendBeacon;
      navigator.sendBeacon = createPatchedSendBeacon(this.origSendBeacon, (entry) => self.record(entry));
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
    if (this.origSendBeacon && typeof navigator !== 'undefined') navigator.sendBeacon = this.origSendBeacon;
    this.installed = false;
    this.emit();
  }
}

export const sharedNetworkHook = new CopiNetworkHook();
