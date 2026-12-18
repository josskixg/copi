import type { ConsoleEntry, ConsoleLevel } from '../types';

const MAX_CONSOLE_ENTRIES = 200;
type Listener = () => void;

function makeId(): string {
  return `con-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function formatConsoleArg(arg: unknown): string {
  if (arg === undefined) return 'undefined';
  if (arg === null) return 'null';
  if (typeof arg === 'string') return arg;
  if (typeof arg === 'number' || typeof arg === 'boolean' || typeof arg === 'bigint') return String(arg);
  if (arg instanceof Error) return `${arg.name}: ${arg.message}${arg.stack ? `\n${arg.stack}` : ''}`;
  try {
    const seen = new WeakSet<object>();
    return JSON.stringify(
      arg,
      (_key, value) => {
        if (typeof value === 'object' && value !== null) {
          if (seen.has(value)) return '[Circular]';
          seen.add(value);
        }
        if (typeof value === 'function') return `[Function ${value.name || 'anonymous'}]`;
        if (typeof value === 'bigint') return `${value.toString()}n`;
        return value;
      },
      2,
    );
  } catch {
    return String(arg);
  }
}

export class CopiConsoleHook {
  private installed = false;
  private entries: ConsoleEntry[] = [];
  private listeners = new Set<Listener>();
  private originals: Partial<Record<'log' | 'info' | 'warn' | 'error', (...args: unknown[]) => void>> = {};
  private onWinError: ((ev: ErrorEvent) => void) | null = null;
  private onUnhandledRejection: ((ev: PromiseRejectionEvent) => void) | null = null;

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

  getEntries(): ConsoleEntry[] {
    return this.entries;
  }

  clear(): void {
    this.entries = [];
    this.emit();
  }

  exportText(entries: ConsoleEntry[] = this.entries): string {
    return entries
      .map((e) => `[${new Date(e.timestamp).toISOString()}] [${e.level.toUpperCase()}] ${e.text}`)
      .join('\n');
  }

  isInstalled(): boolean {
    return this.installed;
  }

  push(level: ConsoleLevel, text: string, isCommand = false): void {
    this.entries = [
      ...this.entries,
      { id: makeId(), timestamp: Date.now(), level, text, isCommand },
    ].slice(-MAX_CONSOLE_ENTRIES);
    this.emit();
  }

  evalExpression(code: string): void {
    const trimmed = code.trim();
    if (!trimmed) return;
    this.push('log', `> ${trimmed}`, true);
    try {
      // Indirect eval runs in global scope; wrap object literals nicely
      let result: unknown;
      try {
        result = (0, eval)(`(${trimmed})`);
      } catch {
        result = (0, eval)(trimmed);
      }
      if (result instanceof Promise) {
        this.push('result', 'Promise { <pending> }');
        result
          .then((val) => this.push('result', `Promise resolved => ${formatConsoleArg(val)}`))
          .catch((err) => this.push('error', `Promise rejected => ${formatConsoleArg(err)}`));
      } else {
        this.push('result', formatConsoleArg(result));
      }
    } catch (err) {
      this.push('error', formatConsoleArg(err));
    }
  }

  install(): void {
    if (this.installed || typeof console === 'undefined') return;
    const levels: Array<'log' | 'info' | 'warn' | 'error'> = ['log', 'info', 'warn', 'error'];
    for (const level of levels) {
      const orig = console[level].bind(console);
      this.originals[level] = console[level];
      console[level] = (...args: unknown[]) => {
        orig(...args);
        const text = args.map(formatConsoleArg).join(' ');
        this.push(level, text);
      };
    }
    if (typeof window !== 'undefined') {
      this.onWinError = (ev: ErrorEvent) => {
        const loc = ev.filename ? ` (${ev.filename}:${ev.lineno}:${ev.colno})` : '';
        const errText = ev.error instanceof Error ? formatConsoleArg(ev.error) : `${ev.message || 'Script error'}${loc}`;
        this.push('error', `[Uncaught Error] ${errText}`);
      };
      this.onUnhandledRejection = (ev: PromiseRejectionEvent) => {
        this.push('error', `[Unhandled Rejection] ${formatConsoleArg(ev.reason)}`);
      };
      window.addEventListener('error', this.onWinError);
      window.addEventListener('unhandledrejection', this.onUnhandledRejection);
    }
    this.installed = true;
    this.emit();
  }

  uninstall(): void {
    if (!this.installed) return;
    for (const [level, fn] of Object.entries(this.originals)) {
      if (fn) {
        (console as unknown as Record<string, unknown>)[level] = fn;
      }
    }
    if (typeof window !== 'undefined') {
      if (this.onWinError) window.removeEventListener('error', this.onWinError);
      if (this.onUnhandledRejection) window.removeEventListener('unhandledrejection', this.onUnhandledRejection);
    }
    this.onWinError = null;
    this.onUnhandledRejection = null;
    this.originals = {};
    this.installed = false;
    this.emit();
  }
}

export const sharedConsoleHook = new CopiConsoleHook();
