import type { CookieItem, SameSiteMode } from '../types';

function escapeSingleQuotedShell(str: string): string {
  return str.replace(/'/g, `'\\''`);
}

function formatCookieHeaderPairs(cookies: CookieItem[]): string {
  return cookies.map((c) => `${c.name}=${c.value}`).join('; ');
}

export function exportCurlSnippet(cookies: CookieItem[], url: string): string {
  const header = formatCookieHeaderPairs(cookies);
  return `curl -i '${escapeSingleQuotedShell(url)}' \\\n  -H 'Cookie: ${escapeSingleQuotedShell(header)}'`;
}

export function exportPythonRequestsSnippet(cookies: CookieItem[], url: string): string {
  const pairs = cookies.map((c) => `    ${JSON.stringify(c.name)}: ${JSON.stringify(c.value)},`).join('\n');
  return [
    'import requests',
    '',
    'cookies = {',
    pairs,
    '}',
    '',
    `response = requests.get(${JSON.stringify(url)}, cookies=cookies)`,
    'print(response.status_code)',
    'print(response.text[:500])',
  ].join('\n');
}

function mapPlaywrightSameSite(mode?: SameSiteMode): 'Strict' | 'Lax' | 'None' {
  if (mode === 'strict') return 'Strict';
  if (mode === 'no_restriction') return 'None';
  return 'Lax';
}

export function exportPlaywrightSnippet(cookies: CookieItem[]): string {
  const mapped = cookies.map((c) => ({
    name: c.name,
    value: c.value,
    domain: c.domain || 'localhost',
    path: c.path || '/',
    httpOnly: Boolean(c.httpOnly),
    secure: Boolean(c.secure),
    sameSite: mapPlaywrightSameSite(c.sameSite),
    ...(c.expirationDate ? { expires: Math.floor(c.expirationDate) } : {}),
  }));
  return `// Playwright (Node.js / TS)\nawait context.addCookies(${JSON.stringify(mapped, null, 2)});`;
}

export function exportPuppeteerSnippet(cookies: CookieItem[], url: string): string {
  const mapped = cookies.map((c) => ({
    name: c.name,
    value: c.value,
    url,
    domain: c.domain || 'localhost',
    path: c.path || '/',
    httpOnly: Boolean(c.httpOnly),
    secure: Boolean(c.secure),
    sameSite: mapPlaywrightSameSite(c.sameSite),
    ...(c.expirationDate ? { expires: Math.floor(c.expirationDate) } : {}),
  }));
  return `// Puppeteer\nawait page.setCookie(...${JSON.stringify(mapped, null, 2)});`;
}

export function exportGoNetHttpSnippet(cookies: CookieItem[], url: string): string {
  const lines = [
    'package main',
    '',
    'import (',
    '\t"fmt"',
    '\t"net/http"',
    ')',
    '',
    'func main() {',
    `\treq, _ := http.NewRequest("GET", ${JSON.stringify(url)}, nil)`,
  ];
  for (const c of cookies) {
    lines.push(`\treq.AddCookie(&http.Cookie{Name: ${JSON.stringify(c.name)}, Value: ${JSON.stringify(c.value)}})`);
  }
  lines.push('\tresp, err := http.DefaultClient.Do(req)');
  lines.push('\tif err != nil { panic(err) }');
  lines.push('\tdefer resp.Body.Close()');
  lines.push('\tfmt.Println(resp.Status)');
  lines.push('}');
  return lines.join('\n');
}

export function exportPowerShellSnippet(cookies: CookieItem[], url: string): string {
  const header = formatCookieHeaderPairs(cookies).replace(/"/g, '`"');
  return [
    '# PowerShell Invoke-WebRequest',
    `$headers = @{ "Cookie" = "${header}" }`,
    `$res = Invoke-WebRequest -Uri ${JSON.stringify(url)} -Headers $headers`,
    '$res.StatusCode',
  ].join('\n');
}
