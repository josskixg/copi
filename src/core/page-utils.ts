import type { EnvironmentInfo, SnippetItem } from '../types';

const UNLOCK_STYLE_ID = '__copi_unlock_style__';
let unlockCleanup: (() => void) | null = null;

export function isPageUnlocked(): boolean {
  return unlockCleanup !== null;
}

export function togglePageUnlocker(): boolean {
  if (unlockCleanup) {
    unlockCleanup();
    unlockCleanup = null;
    return false;
  }

  const style = document.createElement('style');
  style.id = UNLOCK_STYLE_ID;
  style.textContent = '* { user-select: text !important; -webkit-user-select: text !important; }';
  (document.head || document.documentElement).appendChild(style);

  const events = ['copy', 'cut', 'paste', 'contextmenu', 'selectstart', 'dragstart'];
  const stopProp = (e: Event) => {
    e.stopPropagation();
  };
  for (const ev of events) {
    window.addEventListener(ev, stopProp, true);
  }

  unlockCleanup = () => {
    style.remove();
    for (const ev of events) {
      window.removeEventListener(ev, stopProp, true);
    }
  };
  return true;
}

export async function gatherEnvironmentInfo(): Promise<EnvironmentInfo> {
  let storageUsageBytes: number | null = null;
  let storageQuotaBytes: number | null = null;
  try {
    if (navigator.storage && typeof navigator.storage.estimate === 'function') {
      const est = await navigator.storage.estimate();
      storageUsageBytes = typeof est.usage === 'number' ? est.usage : null;
      storageQuotaBytes = typeof est.quota === 'number' ? est.quota : null;
    }
  } catch {
    // ignore
  }

  const serviceWorkers: EnvironmentInfo['serviceWorkers'] = [];
  try {
    if (navigator.serviceWorker && typeof navigator.serviceWorker.getRegistrations === 'function') {
      const regs = await navigator.serviceWorker.getRegistrations();
      for (const r of regs) {
        const sw = r.active || r.waiting || r.installing;
        serviceWorkers.push({
          scope: r.scope,
          scriptURL: sw?.scriptURL ?? '(unknown)',
          state: sw?.state ?? 'registered',
        });
      }
    }
  } catch {
    // ignore
  }

  return {
    url: location.href,
    origin: location.origin,
    userAgent: navigator.userAgent,
    language: navigator.language,
    platform: navigator.platform || 'unknown',
    online: navigator.onLine,
    cookieEnabled: navigator.cookieEnabled,
    referrer: document.referrer || '(direct)',
    viewport: `${window.innerWidth} × ${window.innerHeight}`,
    screen: `${screen.width} × ${screen.height}`,
    dpr: window.devicePixelRatio || 1,
    storageUsageBytes,
    storageQuotaBytes,
    serviceWorkers,
  };
}

export async function unregisterAllServiceWorkers(): Promise<number> {
  if (!navigator.serviceWorker || typeof navigator.serviceWorker.getRegistrations !== 'function') {
    return 0;
  }
  const regs = await navigator.serviceWorker.getRegistrations();
  let count = 0;
  for (const r of regs) {
    if (await r.unregister()) count++;
  }
  return count;
}

export const DEFAULT_SNIPPETS: SnippetItem[] = [
  {
    id: 'preset-dump-cookies',
    name: 'Log cookies & storage keys',
    code: 'console.log({ cookies: document.cookie, localKeys: Object.keys(localStorage), sessionKeys: Object.keys(sessionStorage) });',
    createdAt: 1,
  },
  {
    id: 'preset-show-hidden',
    name: 'Reveal hidden password / input fields',
    code: 'document.querySelectorAll("input[type=password], input[type=hidden]").forEach(el => { el.type = "text"; el.style.outline = "2px solid #ffb96e"; });',
    createdAt: 2,
  },
  {
    id: 'preset-remove-overlays',
    name: 'Remove fixed modal / backdrop overlays',
    code: 'document.querySelectorAll("*").forEach(el => { if (el.id === "copi-cookie-pookie-host") return; const cs = getComputedStyle(el); if ((cs.position === "fixed" || cs.position === "sticky") && parseInt(cs.zIndex, 10) > 100 && el.offsetHeight > window.innerHeight * 0.6) el.remove(); });',
    createdAt: 3,
  },
  {
    id: 'preset-reload-nocache',
    name: 'Force reload (bypass cache param)',
    code: 'const u = new URL(location.href); u.searchParams.set("_copi_ts", Date.now().toString()); location.href = u.href;',
    createdAt: 4,
  },
];

export function runSnippetCode(code: string): { ok: boolean; result: string } {
  try {
    const out = (0, eval)(code);
    return { ok: true, result: out === undefined ? 'OK' : String(out) };
  } catch (err) {
    return { ok: false, result: err instanceof Error ? err.message : String(err) };
  }
}

export function formatBytes(bytes: number | null): string {
  if (bytes === null || !Number.isFinite(bytes)) return 'N/A';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}
