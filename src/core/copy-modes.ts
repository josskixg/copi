import {
  exportCookieHeader,
  exportCurlSnippet,
  exportEditThisCookieJson,
  exportGoNetHttpSnippet,
  exportNetscapeCookiesTxt,
  exportPlaywrightSnippet,
  exportPowerShellSnippet,
  exportPuppeteerSnippet,
  exportPythonRequestsSnippet,
  exportSetCookieHeaders,
} from './formats';
import type { CookieItem, StorageEntry } from '../types';

export type CookieCopyMode =
  | 'json'
  | 'plain'
  | 'header'
  | 'set-cookie'
  | 'netscape'
  | 'curl'
  | 'python'
  | 'playwright'
  | 'puppeteer'
  | 'go'
  | 'powershell';

export const COOKIE_COPY_MODES: ReadonlyArray<{ id: CookieCopyMode; label: string; ext: string; mime: string }> = [
  { id: 'json', label: 'JSON', ext: 'json', mime: 'application/json' },
  { id: 'plain', label: 'Plain', ext: 'txt', mime: 'text/plain' },
  { id: 'header', label: 'Header', ext: 'txt', mime: 'text/plain' },
  { id: 'set-cookie', label: 'Set-Cookie', ext: 'txt', mime: 'text/plain' },
  { id: 'netscape', label: 'Netscape', ext: 'txt', mime: 'text/plain' },
  { id: 'curl', label: 'cURL', ext: 'sh', mime: 'text/plain' },
  { id: 'python', label: 'Python', ext: 'py', mime: 'text/plain' },
  { id: 'playwright', label: 'Playwright', ext: 'js', mime: 'text/javascript' },
  { id: 'puppeteer', label: 'Puppeteer', ext: 'js', mime: 'text/javascript' },
  { id: 'go', label: 'Go', ext: 'go', mime: 'text/plain' },
  { id: 'powershell', label: 'PowerShell', ext: 'ps1', mime: 'text/plain' },
];

export function formatCookiesForCopy(mode: CookieCopyMode, cookies: CookieItem[], url = 'https://example.com/'): string {
  switch (mode) {
    case 'plain':
      return cookies.map((c) => `${c.name}=${c.value}`).join('\n');
    case 'header':
      return `Cookie: ${exportCookieHeader(cookies)}`;
    case 'set-cookie':
      return exportSetCookieHeaders(cookies);
    case 'netscape':
      return exportNetscapeCookiesTxt(cookies);
    case 'curl':
      return exportCurlSnippet(cookies, url);
    case 'python':
      return exportPythonRequestsSnippet(cookies, url);
    case 'playwright':
      return exportPlaywrightSnippet(cookies);
    case 'puppeteer':
      return exportPuppeteerSnippet(cookies, url);
    case 'go':
      return exportGoNetHttpSnippet(cookies, url);
    case 'powershell':
      return exportPowerShellSnippet(cookies, url);
    case 'json':
    default:
      return exportEditThisCookieJson(cookies);
  }
}

export function getCookieCopyMeta(mode: CookieCopyMode): { id: CookieCopyMode; label: string; ext: string; mime: string } {
  return COOKIE_COPY_MODES.find((m) => m.id === mode) ?? COOKIE_COPY_MODES[0];
}

export type StorageCopyMode = 'json' | 'plain' | 'js' | 'env' | 'csv' | 'tsv';

export const STORAGE_COPY_MODES: ReadonlyArray<{ id: StorageCopyMode; label: string; ext: string; mime: string }> = [
  { id: 'json', label: 'JSON', ext: 'json', mime: 'application/json' },
  { id: 'plain', label: 'Plain', ext: 'txt', mime: 'text/plain' },
  { id: 'js', label: 'JS', ext: 'js', mime: 'text/javascript' },
  { id: 'env', label: 'ENV', ext: 'env', mime: 'text/plain' },
  { id: 'csv', label: 'CSV', ext: 'csv', mime: 'text/csv' },
  { id: 'tsv', label: 'TSV', ext: 'tsv', mime: 'text/tab-separated-values' },
];

function escapeCsvCell(val: string): string {
  if (/[",\r\n]/.test(val)) return `"${val.replace(/"/g, '""')}"`;
  return val;
}

export function formatStorageForCopy(
  mode: StorageCopyMode,
  area: 'localStorage' | 'sessionStorage',
  entries: StorageEntry[],
): string {
  const obj = Object.fromEntries(entries.map((e) => [e.key, e.value]));
  switch (mode) {
    case 'plain':
      return entries.map((e) => `${e.key}=${e.value}`).join('\n');
    case 'js':
      return `Object.entries(${JSON.stringify(obj, null, 2)}).forEach(([k, v]) => ${area}.setItem(k, String(v)));`;
    case 'env':
      return entries.map((e) => `${e.key}=${JSON.stringify(e.value)}`).join('\n');
    case 'csv':
      return ['key,value', ...entries.map((e) => `${escapeCsvCell(e.key)},${escapeCsvCell(e.value)}`)].join('\n');
    case 'tsv':
      return ['key\tvalue', ...entries.map((e) => `${e.key.replace(/[\t\r\n]/g, ' ')}\t${e.value.replace(/[\t\r\n]/g, ' ')}`)].join('\n');
    case 'json':
    default:
      return JSON.stringify(obj, null, 2);
  }
}

export function getStorageCopyMeta(mode: StorageCopyMode): { id: StorageCopyMode; label: string; ext: string; mime: string } {
  return STORAGE_COPY_MODES.find((m) => m.id === mode) ?? STORAGE_COPY_MODES[0];
}
