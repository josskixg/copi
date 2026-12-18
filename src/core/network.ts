import type { NetworkEntry } from '../types';

const MAX_NETWORK_ENTRIES = 150;
const MAX_BODY_CHARS = 32_768;

type Listener = () => void;

function makeId(): string {
  return `net-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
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

export class CopiNetworkHook {
  private installed = false;
  private paused = false;
  private entries: NetworkEntry[] = [];
  private listeners = new Set<Listener>();

  private origFetch: typeof window.fetch | null = null;
  private origXhrOpen: typeof XMLHttpRequest.prototype.open | null = null;
  private origXhrSetHeader: typeof XMLHttpRequest.prototype.setRequestHeader | null = null;
  private origXhrSend: typeof XMLHttpRequest.prototype.send | null = null;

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

  clear(): void {
    this.entries = [];
    this.emit();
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
    if (this.paused) return;
    this.entries = [entry, ...this.entries].slice(0, MAX_NETWORK_ENTRIES);
    this.emit();
  }

  async replay(entry: NetworkEntry): Promise<NetworkEntry> {
    const fetchFn = this.origFetch ? this.origFetch.bind(window) : window.fetch.bind(window);
    const start = performance.now();
    const init: RequestInit = {
      method: entry.method,
      headers: entry.requestHeaders,
      credentials: 'include',
    };
    if (entry.requestBody && entry.method !== 'GET' && entry.method !== 'HEAD') {
      init.body = entry.requestBody;
    }

    try {
      const res = await fetchFn(entry.url, init);
      const text = await res.clone().text().catch(() => null);
      const replayed: NetworkEntry = {
        id: makeId(),
        timestamp: Date.now(),
        kind: 'fetch',
        method: entry.method,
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
        id: makeId(),
        timestamp: Date.now(),
        kind: 'fetch',
        method: entry.method,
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

    // 1. Hook window.fetch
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
        const reqBody = stringifyBody(init?.body ?? null);

        try {
          const res = await origFetch(input, init);
          const cloned = res.clone();
          const durationMs = Math.round(performance.now() - start);
          const resHeaders = normalizeHeaders(res.headers);

          cloned
            .text()
            .then((text) => {
              self.record({
                id: makeId(),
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
                id: makeId(),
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
            id: makeId(),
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
              id: makeId(),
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

    this.installed = true;
    this.emit();
  }

  uninstall(): void {
    if (!this.installed) return;
    if (this.origFetch) window.fetch = this.origFetch;
    if (this.origXhrOpen) XMLHttpRequest.prototype.open = this.origXhrOpen;
    if (this.origXhrSetHeader) XMLHttpRequest.prototype.setRequestHeader = this.origXhrSetHeader;
    if (this.origXhrSend) XMLHttpRequest.prototype.send = this.origXhrSend;
    this.installed = false;
    this.emit();
  }
}

export const sharedNetworkHook = new CopiNetworkHook();
