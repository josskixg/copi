import type { FreezeRule, WatchActionType, WatcherEvent, WatchTargetType } from '../types';

const MAX_WATCHER_EVENTS = 300;
const FREEZE_STORAGE_KEY = '__copi_freeze_rules_v1__';

type Listener = () => void;

function parseDocumentCookiesMap(rawCookieString: string): Map<string, string> {
  const map = new Map<string, string>();
  if (!rawCookieString) return map;
  for (const part of rawCookieString.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (name) map.set(name, val);
  }
  return map;
}

export function parseCookieAssignment(assignment: string): { name: string; value: string; isDeleting: boolean } {
  const parts = assignment.split(';').map((p) => p.trim());
  const first = parts[0] ?? '';
  const eq = first.indexOf('=');
  const name = eq >= 0 ? first.slice(0, eq).trim() : first.trim();
  const value = eq >= 0 ? first.slice(eq + 1).trim() : '';

  let isDeleting = false;
  for (let i = 1; i < parts.length; i++) {
    const low = parts[i].toLowerCase();
    if (low.startsWith('max-age=')) {
      const n = Number(low.slice('max-age='.length));
      if (Number.isFinite(n) && n <= 0) isDeleting = true;
    } else if (low.startsWith('expires=')) {
      const ts = Date.parse(parts[i].slice('expires='.length));
      if (Number.isFinite(ts) && ts <= Date.now()) isDeleting = true;
    }
  }
  return { name, value, isDeleting };
}

function captureCallerStack(): { stack: string; caller: string } {
  const err = new Error();
  const raw = err.stack ?? '';
  const lines = raw
    .split('\n')
    .slice(1)
    .map((l) => l.trim())
    .filter(
      (l) =>
        l &&
        !l.includes('captureCallerStack') &&
        !l.includes('CopiWatcher') &&
        !l.includes('__copi') &&
        !l.includes('copi.min.js') &&
        !l.includes('copi.user.js') &&
        !/\/content\.js:\d+/.test(l),
    );
  const cleaned = lines.slice(0, 8);
  const top = cleaned[0] ?? 'inline / anonymous';
  return {
    stack: cleaned.join('\n') || 'Unavailable',
    caller: top.replace(/^at\s+/, ''),
  };
}

function makeId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export class CopiWatcher {
  private installed = false;
  private paused = false;
  private internalDepth = 0;
  private events: WatcherEvent[] = [];
  private rules: FreezeRule[] = [];
  private listeners = new Set<Listener>();

  private origCookieDesc: PropertyDescriptor | undefined;
  private cookieTargetProto: object | null = null;
  private origSetItem: typeof Storage.prototype.setItem | null = null;
  private origRemoveItem: typeof Storage.prototype.removeItem | null = null;
  private origClear: typeof Storage.prototype.clear | null = null;

  constructor() {
    this.loadPersistedRules();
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
        // Ignore subscriber error
      }
    }
  }

  getEvents(): WatcherEvent[] {
    return this.events;
  }

  clearEvents(): void {
    this.events = [];
    this.emit();
  }

  pushExternalEvent(event: Omit<WatcherEvent, 'id'>): void {
    if (this.paused && event.action !== 'blocked') return;
    const evt: WatcherEvent = {
      ...event,
      id: makeId(),
    };
    this.events = [evt, ...this.events].slice(0, MAX_WATCHER_EVENTS);
    this.emit();
  }

  exportEventsJson(): string {
    return JSON.stringify(
      {
        format: 'copi-watcher-log',
        exportedAt: new Date().toISOString(),
        events: this.events,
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

  getRules(): FreezeRule[] {
    return this.rules;
  }

  isFrozen(target: WatchTargetType, key: string, host?: string): boolean {
    const activeHost = (host ?? (typeof location !== 'undefined' ? location.hostname : '')).replace(/^\./, '').toLowerCase();
    return this.rules.some((r) => {
      if (!r.enabled || r.target !== target || r.key !== key) return false;
      if (!r.domain || !activeHost) return true;
      const ruleDom = r.domain.replace(/^\./, '').toLowerCase();
      return activeHost === ruleDom || activeHost.endsWith(`.${ruleDom}`);
    });
  }

  toggleFreeze(target: WatchTargetType, key: string, currentValue: string | null, domain?: string): FreezeRule {
    const existing = this.rules.find((r) => r.target === target && r.key === key);
    if (existing) {
      existing.enabled = !existing.enabled;
      if (existing.enabled && currentValue !== undefined) {
        existing.lockedValue = currentValue;
      }
      this.persistRules();
      this.emit();
      return existing;
    }
    const created: FreezeRule = {
      id: makeId(),
      target,
      key,
      domain,
      lockedValue: currentValue,
      enabled: true,
      createdAt: Date.now(),
    };
    this.rules = [created, ...this.rules];
    this.persistRules();
    this.emit();
    return created;
  }

  removeRule(id: string): void {
    this.rules = this.rules.filter((r) => r.id !== id);
    this.persistRules();
    this.emit();
  }

  setRules(rules: FreezeRule[]): void {
    this.rules = rules;
    this.persistRules();
    this.emit();
  }

  withInternalMutation<T>(fn: () => T): T {
    this.internalDepth++;
    try {
      return fn();
    } finally {
      this.internalDepth = Math.max(0, this.internalDepth - 1);
    }
  }

  private pushEvent(
    target: WatchTargetType,
    action: WatchActionType,
    key: string,
    before: string | null,
    after: string | null,
  ): void {
    if (this.paused && action !== 'blocked') return;
    if (key === FREEZE_STORAGE_KEY || key.startsWith('__copi_')) return;
    const { stack, caller } = captureCallerStack();
    const evt: WatcherEvent = {
      id: makeId(),
      timestamp: Date.now(),
      target,
      action,
      key,
      before,
      after,
      stack,
      caller,
    };
    this.events = [evt, ...this.events].slice(0, MAX_WATCHER_EVENTS);
    this.emit();
  }

  private persistRules(): void {
    if (typeof localStorage === 'undefined') return;
    this.withInternalMutation(() => {
      try {
        localStorage.setItem(FREEZE_STORAGE_KEY, JSON.stringify(this.rules));
      } catch {
        // Ignore quota / opaque origin errors
      }
    });
  }

  private loadPersistedRules(): void {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(FREEZE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        this.rules = parsed.filter((r) => r && typeof r.key === 'string' && typeof r.target === 'string');
      }
    } catch {
      // Ignore parse errors
    }
  }

  install(): void {
    if (this.installed || typeof document === 'undefined') return;

    // 1. Hook document.cookie descriptor
    const protoCandidates: object[] = [Document.prototype];
    if (typeof HTMLDocument !== 'undefined' && HTMLDocument.prototype) {
      protoCandidates.unshift(HTMLDocument.prototype);
    }

    for (const proto of protoCandidates) {
      const desc = Object.getOwnPropertyDescriptor(proto, 'cookie');
      if (desc && desc.configurable && desc.get && desc.set) {
        this.origCookieDesc = desc;
        this.cookieTargetProto = proto;
        const self = this;

        Object.defineProperty(proto, 'cookie', {
          configurable: true,
          enumerable: desc.enumerable ?? true,
          get() {
            return desc.get!.call(this);
          },
          set(val: string) {
            const rawVal = String(val);
            if (self.internalDepth > 0) {
              desc.set!.call(this, rawVal);
              return;
            }
            const beforeMap = parseDocumentCookiesMap(desc.get!.call(this));
            const parsed = parseCookieAssignment(rawVal);
            const before = beforeMap.get(parsed.name) ?? null;

            if (parsed.name && self.isFrozen('cookie', parsed.name)) {
              self.pushEvent('cookie', 'blocked', parsed.name, before, parsed.isDeleting ? null : parsed.value);
              return;
            }

            desc.set!.call(this, rawVal);
            const afterMap = parseDocumentCookiesMap(desc.get!.call(this));
            const after = afterMap.get(parsed.name) ?? null;
            const action: WatchActionType = parsed.isDeleting || after === null ? 'remove' : 'set';
            self.pushEvent('cookie', action, parsed.name || '(raw)', before, after);
          },
        });
        break;
      }
    }

    // 2. Hook Storage.prototype (covers both localStorage and sessionStorage)
    if (typeof Storage !== 'undefined' && Storage.prototype) {
      const origSet = Storage.prototype.setItem;
      const origRemove = Storage.prototype.removeItem;
      const origClear = Storage.prototype.clear;
      this.origSetItem = origSet;
      this.origRemoveItem = origRemove;
      this.origClear = origClear;
      const self = this;

      const resolveTarget = (ctx: Storage): WatchTargetType | null => {
        try {
          if (ctx === window.localStorage) return 'localStorage';
          if (ctx === window.sessionStorage) return 'sessionStorage';
        } catch {
          return null;
        }
        return null;
      };

      Storage.prototype.setItem = function (key: string, value: string) {
        const target = resolveTarget(this);
        if (!target || self.internalDepth > 0 || key.startsWith('__copi_')) {
          return origSet.call(this, key, value);
        }
        const before = this.getItem(key);
        const strVal = String(value);
        if (self.isFrozen(target, key)) {
          self.pushEvent(target, 'blocked', key, before, strVal);
          return;
        }
        origSet.call(this, key, strVal);
        self.pushEvent(target, 'set', key, before, strVal);
      };

      Storage.prototype.removeItem = function (key: string) {
        const target = resolveTarget(this);
        if (!target || self.internalDepth > 0 || key.startsWith('__copi_')) {
          return origRemove.call(this, key);
        }
        const before = this.getItem(key);
        if (self.isFrozen(target, key)) {
          self.pushEvent(target, 'blocked', key, before, null);
          return;
        }
        origRemove.call(this, key);
        self.pushEvent(target, 'remove', key, before, null);
      };

      Storage.prototype.clear = function () {
        const target = resolveTarget(this);
        if (!target || self.internalDepth > 0) {
          return origClear.call(this);
        }
        // Preserve frozen keys + internal copi keys across clear()
        const beforeCount = this.length;
        const preserved: Array<[string, string]> = [];
        for (let i = 0; i < this.length; i++) {
          const k = this.key(i);
          if (!k) continue;
          if (k.startsWith('__copi_') || self.isFrozen(target, k)) {
            const v = this.getItem(k);
            if (v !== null) preserved.push([k, v]);
          }
        }
        origClear.call(this);
        for (const [k, v] of preserved) {
          origSet.call(this, k, v);
        }
        self.pushEvent(target, 'clear', '(all)', `${beforeCount} items`, `${preserved.length} kept`);
      };
    }

    this.installed = true;
    this.emit();
  }

  uninstall(): void {
    if (!this.installed) return;
    if (this.cookieTargetProto && this.origCookieDesc) {
      try {
        Object.defineProperty(this.cookieTargetProto, 'cookie', this.origCookieDesc);
      } catch {
        // Ignore restore failure
      }
    }
    if (this.origSetItem) Storage.prototype.setItem = this.origSetItem;
    if (this.origRemoveItem) Storage.prototype.removeItem = this.origRemoveItem;
    if (this.origClear) Storage.prototype.clear = this.origClear;
    this.installed = false;
    this.emit();
  }
}

export const sharedWatcher = new CopiWatcher();
