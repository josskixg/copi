import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = process.cwd();
const SVG_PATH = join(ROOT, 'brand/social/copi-social-preview.svg');
const PNG_PATH = join(ROOT, 'brand/social/copi-social-preview.png');
const TARGET_W = 1280;
const TARGET_H = 640;

const BROWSER_CANDIDATES = [
  process.env.CHROME_BIN,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium-browser',
  '/usr/bin/chromium',
].filter((p): p is string => Boolean(p));

function findHeadlessBrowser(): string | null {
  for (const candidate of BROWSER_CANDIDATES) {
    if (existsSync(candidate)) return candidate;
  }
  return null;
}

export function readPngSize(filePath: string): { width: number; height: number } | null {
  if (!existsSync(filePath)) return null;
  const buf = readFileSync(filePath);
  if (buf.length < 24) return null;
  // PNG magic: 89 50 4E 47 0D 0A 1A 0A
  if (buf[0] !== 0x89 || buf[1] !== 0x50 || buf[2] !== 0x4e || buf[3] !== 0x47) return null;
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

export function buildSocialPreviewPng(opts: { force?: boolean; silentIfNoBrowser?: boolean } = {}): boolean {
  if (!existsSync(SVG_PATH)) {
    throw new Error(`Missing social preview SVG: ${SVG_PATH}`);
  }

  if (!opts.force && existsSync(PNG_PATH)) {
    const svgMtime = statSync(SVG_PATH).mtimeMs;
    const pngMtime = statSync(PNG_PATH).mtimeMs;
    const dims = readPngSize(PNG_PATH);
    if (pngMtime >= svgMtime && dims && dims.width === TARGET_W && dims.height === TARGET_H) {
      return false;
    }
  }

  const browser = findHeadlessBrowser();
  if (!browser) {
    if (opts.silentIfNoBrowser && existsSync(PNG_PATH)) {
      return false;
    }
    throw new Error('No headless Chromium/Chrome/Edge binary found to render copi-social-preview.png.');
  }

  const svgMarkup = readFileSync(SVG_PATH, 'utf8');
  const tmpDir = mkdtempSync(join(tmpdir(), 'copi-social-'));
  const htmlPath = join(tmpDir, 'social.html');
  const outPng = join(tmpDir, 'out.png');

  try {
    const html = `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8" />
<style>
  html, body {
    margin: 0;
    padding: 0;
    width: ${TARGET_W}px;
    height: ${TARGET_H}px;
    overflow: hidden;
    background: #0C0D11;
  }
  svg {
    display: block;
    width: ${TARGET_W}px;
    height: ${TARGET_H}px;
  }
</style>
</head>
<body>${svgMarkup}</body>
</html>`;
    writeFileSync(htmlPath, html, 'utf8');

    const proc = Bun.spawnSync(
      [
        browser,
        '--headless=new',
        '--disable-gpu',
        '--no-sandbox',
        '--hide-scrollbars',
        '--force-device-scale-factor=1',
        `--window-size=${TARGET_W},${TARGET_H}`,
        `--screenshot=${outPng}`,
        pathToFileURL(htmlPath).href,
      ],
      { stdout: 'pipe', stderr: 'pipe' },
    );

    if (proc.exitCode !== 0 || !existsSync(outPng)) {
      throw new Error(`Headless screenshot failed (code ${proc.exitCode}): ${proc.stderr.toString()}`);
    }

    const rendered = readFileSync(outPng);
    writeFileSync(PNG_PATH, rendered);
    const dims = readPngSize(PNG_PATH);
    if (!dims || dims.width !== TARGET_W) {
      throw new Error(`Unexpected social preview PNG dimensions: ${JSON.stringify(dims)}`);
    }
    return true;
  } finally {
    rmSync(tmpDir, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  const rebuilt = buildSocialPreviewPng({ force: true });
  const dims = readPngSize(PNG_PATH);
  console.log(`Social preview PNG ${rebuilt ? 'rebuilt' : 'up-to-date'}: brand/social/copi-social-preview.png (${dims?.width}x${dims?.height})`);
}
