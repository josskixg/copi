import type { MockRule, NetworkEntry, WebSocketFrame } from '../types';
import {
  buildCurlFromNetwork,
  buildFetchFromNetwork,
  buildHarLog,
  buildInterceptedEntry,
  createPatchedWebSocket,
  makeNetId as makeId,
  matchMockRule,
  normalizeHeaders,
  parseRawXhrHeaders,
  stringifyBody,
  truncateBody,
} from './network-utils';

export { buildCurlFromNetwork, buildFetchFromNetwork, buildHarLog, matchMockRule };

const MAX_NETWORK_ENTRIES = 200;
const MAX_WS_FRAMES = 200;
const MOCK_RULES_KEY = '__copi_mock_rules_v1__';

type Listener = () => void;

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
            const entry = buildInterceptedEntry('xhr', meta.method, meta.url, { ...meta.headers }, reqBody, mock);
            self.record(entry);
            if (mock.action === 'block') {
              setTimeout(() => {
                this.dispatchEvent(new Event('error'));
                this.dispatchEvent(new Event('loadend'));
              }, 0);
              return;
            }
            const mockStatus = entry.status;
            const mockType = mock.contentType || 'application/json';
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
      this.origWebSocket = window.WebSocket;
      window.WebSocket = createPatchedWebSocket(this.origWebSocket, (frame) => self.recordWs(frame));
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
