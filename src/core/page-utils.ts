import type {
  ConsoleEntry,
  CookieAuditReport,
  CopiSettings,
  EnvironmentInfo,
  FreezeRule,
  MockRule,
  NetworkEntry,
  SnippetItem,
  TokenFinding,
} from '../types';
import { COPI_SCHEMA_VERSION } from '../version';
import { maskSecretValue } from './decoders';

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

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export interface DiagnosticReportInput {
  domain: string;
  env: EnvironmentInfo | null;
  audit: CookieAuditReport;
  tokens: TokenFinding[];
  consoleEntries: ConsoleEntry[];
  networkEntries: NetworkEntry[];
  maskSecrets: boolean;
}

export function buildDiagnosticReport(input: DiagnosticReportInput): {
  json: string;
  markdown: string;
} {
  const consoleErrors = input.consoleEntries
    .filter((e) => e.level === 'error')
    .map((e) => ({ time: new Date(e.timestamp).toISOString(), text: e.text }));

  const failedRequests = input.networkEntries
    .filter((r) => r.status === 0 || r.status >= 400)
    .map((r) => ({
      time: new Date(r.timestamp).toISOString(),
      method: r.method,
      url: r.url,
      status: r.status,
      durationMs: r.durationMs,
      error: r.error ?? null,
    }));

  const tokens = input.tokens.map((t) => ({
    source: t.source,
    location: t.location,
    kind: t.kind,
    preview: input.maskSecrets ? maskSecretValue(t.value) : t.preview,
    expired: t.jwt?.isExpired ?? null,
  }));

  const payload = {
    format: 'copi-diagnostic-report',
    version: COPI_SCHEMA_VERSION,
    generatedAt: new Date().toISOString(),
    domain: input.domain,
    secretsMasked: input.maskSecrets,
    environment: input.env,
    cookieAudit: input.audit,
    tokens,
    consoleErrors,
    failedRequests,
  };

  const lines: string[] = [
    `# Copi Diagnostic Report (${input.domain || 'unknown'})`,
    '',
    `- Generated: ${payload.generatedAt}`,
    `- Secrets Masked: ${input.maskSecrets ? 'Yes' : 'No'}`,
    `- Cookie Audit Score: **${input.audit.score}/100** (${input.audit.totalCookies} cookies, ${input.audit.httpOnlyCount} HttpOnly, ${input.audit.headerBytes} B header)`,
    `- Tokens Found: ${tokens.length}`,
    `- Console Errors: ${consoleErrors.length}`,
    `- Failed HTTP Requests (0 / >=400): ${failedRequests.length}`,
    '',
  ];

  if (input.env) {
    lines.push(
      '## Environment',
      `- URL: ${input.env.url}`,
      `- Viewport: ${input.env.viewport} @ ${input.env.dpr}x`,
      `- Online / Cookies: ${input.env.online} / ${input.env.cookieEnabled}`,
      `- User-Agent: ${input.env.userAgent}`,
      '',
    );
  }

  if (input.audit.issues.length > 0) {
    lines.push('## Cookie Audit Issues');
    for (const iss of input.audit.issues) {
      lines.push(`- [${iss.severity.toUpperCase()}] **${iss.title}** (${iss.cookieName ?? iss.domain ?? 'origin'}): ${iss.detail}`);
    }
    lines.push('');
  }

  if (tokens.length > 0) {
    lines.push('## Detected Tokens');
    for (const t of tokens) {
      lines.push(`- [${t.kind.toUpperCase()}] \`${t.location}\` (${t.source}): \`${t.preview}\``);
    }
    lines.push('');
  }

  if (consoleErrors.length > 0) {
    lines.push('## Console Errors');
    for (const e of consoleErrors) {
      lines.push(`- \`${e.time}\`: ${e.text.replace(/\n/g, ' ')}`);
    }
    lines.push('');
  }

  if (failedRequests.length > 0) {
    lines.push('## Failed Network Requests');
    for (const r of failedRequests) {
      lines.push(`- \`${r.method} ${r.url}\` → **${r.status || 'ERR'}** (${r.durationMs}ms)${r.error ? `: ${r.error}` : ''}`);
    }
    lines.push('');
  }

  return { json: JSON.stringify(payload, null, 2), markdown: lines.join('\n') };
}

export interface CopiSettingsBackup {
  format: 'copi-settings-backup';
  version: typeof COPI_SCHEMA_VERSION;
  exportedAt: string;
  settings: Partial<CopiSettings>;
  freezeRules: FreezeRule[];
  mockRules: MockRule[];
  snippets: SnippetItem[];
}

export function buildSettingsBackup(input: {
  settings: CopiSettings;
  freezeRules: FreezeRule[];
  mockRules: MockRule[];
  snippets: SnippetItem[];
}): string {
  const backup: CopiSettingsBackup = {
    format: 'copi-settings-backup',
    version: COPI_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    settings: input.settings,
    freezeRules: input.freezeRules,
    mockRules: input.mockRules,
    snippets: input.snippets,
  };
  return JSON.stringify(backup, null, 2);
}

export function parseSettingsBackup(raw: string): CopiSettingsBackup {
  const parsed = JSON.parse(raw) as Partial<CopiSettingsBackup>;
  if (!parsed || parsed.format !== 'copi-settings-backup') {
    throw new Error('Not a valid Copi settings backup JSON.');
  }
  return {
    format: 'copi-settings-backup',
    version: COPI_SCHEMA_VERSION,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    settings: parsed.settings && typeof parsed.settings === 'object' ? parsed.settings : {},
    freezeRules: Array.isArray(parsed.freezeRules) ? parsed.freezeRules : [],
    mockRules: Array.isArray(parsed.mockRules) ? parsed.mockRules : [],
    snippets: Array.isArray(parsed.snippets) ? parsed.snippets : [],
  };
}
