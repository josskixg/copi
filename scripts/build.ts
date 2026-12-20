import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { COPI_VERSION } from '../src/version';
import { buildSocialPreviewPng } from './build-social';
import { buildPagesHtml } from './pages-template';

const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');
const VERSION = COPI_VERSION;

function syncJsonVersion(relPath: string): void {
  const fullPath = join(ROOT, relPath);
  const parsed = JSON.parse(readFileSync(fullPath, 'utf8')) as { version?: string };
  if (parsed.version !== VERSION) {
    parsed.version = VERSION;
    writeFileSync(fullPath, JSON.stringify(parsed, null, 2) + '\n', 'utf8');
  }
}

const REPO_URL = 'https://github.com/josskixg/copi';
const PAGES_BASE_URL = 'https://josskixg.github.io/copi';
const USERSCRIPT_DOWNLOAD_URL = `${REPO_URL}/releases/latest/download/copi.user.js`;
const DEFAULT_STANDALONE_URL = `${PAGES_BASE_URL}/copi.min.js`;

const USERSCRIPT_HEADER = `// ==UserScript==
// @name         Copi (Cookie Pookie)
// @namespace    ${REPO_URL}
// @version      ${VERSION}
// @description  OP Cookie, Storage, IndexedDB, Live Watcher, JWT Decoder & Session Vault (Tampermonkey / Violentmonkey)
// @author       josskixg
// @run-at       document-end
// @match        https://*/*
// @match        http://*/*
// @noframes
// @grant        GM_cookie
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_getTab
// @grant        GM_saveTab
// @grant        GM_registerMenuCommand
// @downloadURL  ${USERSCRIPT_DOWNLOAD_URL}
// @updateURL    ${USERSCRIPT_DOWNLOAD_URL}
// ==/UserScript==

`;

const VIA_USERSCRIPT_HEADER = `// ==UserScript==
// @name         Copi (Cookie Pookie) (Via)
// @namespace    https://viayoo.com/copi
// @version      ${VERSION}
// @description  Cookie, Storage, IndexedDB, Live Watcher, JWT Decoder & Session Vault for Via Browser
// @author       josskixg
// @run-at       document-end
// @match        https://*/*
// @match        http://*/*
// @noframes
// @grant        none
// ==/UserScript==

`;

const VIA_LOADER_USERSCRIPT = `${VIA_USERSCRIPT_HEADER}(function() {
  'use strict';
  try { if (window.top !== window.self) return; } catch (e) { return; }
  if (window.__COPI__ && typeof window.__COPI__.toggle === 'function') return;
  var s = document.createElement('script');
  s.src = '${DEFAULT_STANDALONE_URL}?v=${VERSION}&t=' + Math.floor(Date.now() / 300000);
  (document.head || document.documentElement).appendChild(s);
})();
`;

function fmtKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(2)} KB`;
}

async function bundleFile(entry: string, outDir: string, outFileName: string, format: 'iife' | 'esm' = 'iife') {
  const res = await Bun.build({
    entrypoints: [entry],
    outdir: outDir,
    naming: outFileName,
    target: 'browser',
    format,
    minify: true,
    sourcemap: 'none',
    define: {
      'process.env.NODE_ENV': '"production"',
    },
  });

  if (!res.success) {
    for (const log of res.logs) {
      console.error(log);
    }
    throw new Error(`Build failed for ${entry}`);
  }
  return res.outputs[0];
}

function buildBookmarkletPage(standaloneJs: string): string {
  return buildPagesHtml({
    version: VERSION,
    repoUrl: REPO_URL,
    pagesBaseUrl: PAGES_BASE_URL,
    standaloneJs,
  });
}

export async function runBuild() {
  const t0 = performance.now();
  syncJsonVersion('package.json');
  syncJsonVersion('extension/manifest.chrome.json');
  syncJsonVersion('extension/manifest.firefox.json');
  buildSocialPreviewPng({ silentIfNoBrowser: true });
  rmSync(DIST, { recursive: true, force: true });

  const standaloneDir = join(DIST, 'standalone');
  const userscriptDir = join(DIST, 'userscript');
  const bookmarkletDir = join(DIST, 'bookmarklet');
  const chromeDir = join(DIST, 'extension-chrome');
  const firefoxDir = join(DIST, 'extension-firefox');

  for (const dir of [standaloneDir, userscriptDir, bookmarkletDir, chromeDir, firefoxDir]) {
    mkdirSync(dir, { recursive: true });
  }

  // 1. Standalone copi.min.js
  const standaloneOut = await bundleFile(
    join(ROOT, 'src/entries/standalone.ts'),
    standaloneDir,
    'copi.min.js',
    'iife',
  );
  const standaloneCode = await standaloneOut.text();

  // 2. Userscripts: Tampermonkey/Violentmonkey (GM_*) + Via Browser (@grant none)
  const userOut = await bundleFile(
    join(ROOT, 'src/entries/userscript.ts'),
    userscriptDir,
    'copi.user.js',
    'iife',
  );
  const userCode = await userOut.text();
  const viaCode = `${VIA_USERSCRIPT_HEADER}(function() {\n  'use strict';\n  ${userCode}\n})();\n`;
  writeFileSync(join(userscriptDir, 'copi.user.js'), USERSCRIPT_HEADER + userCode, 'utf8');
  writeFileSync(join(userscriptDir, 'copi.via.user.js'), viaCode, 'utf8');
  writeFileSync(join(userscriptDir, 'copi.via-loader.user.js'), VIA_LOADER_USERSCRIPT, 'utf8');

  // 3. Bookmarklet & GitHub Pages artifacts (with favicons copied alongside)
  const defaultLoader = `javascript:(()=>{if(window.__COPI__&&typeof window.__COPI__.toggle==='function'){window.__COPI__.toggle();return;}const s=document.createElement('script');s.src='${DEFAULT_STANDALONE_URL}?t='+Date.now();document.head.appendChild(s);})();`;
  writeFileSync(join(bookmarkletDir, 'loader.txt'), defaultLoader, 'utf8');
  writeFileSync(join(bookmarkletDir, 'inline.txt'), `javascript:${encodeURIComponent(standaloneCode)}`, 'utf8');
  writeFileSync(join(bookmarkletDir, 'bookmarklet.html'), buildBookmarkletPage(standaloneCode), 'utf8');
  writeFileSync(join(bookmarkletDir, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${PAGES_BASE_URL}/sitemap.xml\n`, 'utf8');
  const today = new Date().toISOString().slice(0, 10);
  writeFileSync(
    join(bookmarkletDir, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url>\n    <loc>${PAGES_BASE_URL}/</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>1.0</priority>\n  </url>\n</urlset>\n`,
    'utf8',
  );
  const webIconsDir = join(ROOT, 'brand/logo/web-icons');
  for (const iconFile of [
    'favicon.ico',
    'favicon.svg',
    'favicon-16.png',
    'favicon-32.png',
    'favicon-48.png',
    'apple-touch-icon.png',
    'icon-192.png',
    'icon-512.png',
    'maskable-512.png',
    'site.webmanifest',
  ]) {
    cpSync(join(webIconsDir, iconFile), join(bookmarkletDir, iconFile));
  }
  const socialPng = join(ROOT, 'brand/social/copi-social-preview.png');
  const socialSvg = join(ROOT, 'brand/social/copi-social-preview.svg');
  if (existsSync(socialPng)) cpSync(socialPng, join(bookmarkletDir, 'social-preview.png'));
  if (existsSync(socialSvg)) cpSync(socialSvg, join(bookmarkletDir, 'social-preview.svg'));

  // 4. Extension bundles (shared JS compiled once, copied to chrome & firefox dirs)
  await bundleFile(join(ROOT, 'src/entries/ext-background.ts'), chromeDir, 'background.js', 'esm');
  await bundleFile(join(ROOT, 'src/entries/ext-content.ts'), chromeDir, 'content.js', 'iife');
  await bundleFile(join(ROOT, 'src/entries/ext-dashboard.tsx'), chromeDir, 'dashboard.js', 'iife');

  // Copy HTML, sync version into built manifests & copy crisp PNG icons
  for (const target of [
    { dir: chromeDir, manifest: 'manifest.chrome.json' },
    { dir: firefoxDir, manifest: 'manifest.firefox.json' },
  ]) {
    if (target.dir !== chromeDir) {
      cpSync(join(chromeDir, 'background.js'), join(target.dir, 'background.js'));
      cpSync(join(chromeDir, 'content.js'), join(target.dir, 'content.js'));
      cpSync(join(chromeDir, 'dashboard.js'), join(target.dir, 'dashboard.js'));
    }
    const manifestData = JSON.parse(readFileSync(join(ROOT, 'extension', target.manifest), 'utf8')) as Record<string, unknown>;
    manifestData.version = VERSION;
    writeFileSync(join(target.dir, 'manifest.json'), JSON.stringify(manifestData, null, 2) + '\n', 'utf8');
    cpSync(join(ROOT, 'extension/popup.html'), join(target.dir, 'popup.html'));
    cpSync(join(ROOT, 'extension/dashboard.html'), join(target.dir, 'dashboard.html'));

    cpSync(join(ROOT, 'extension/icons'), join(target.dir, 'icons'), { recursive: true });
  }

  const elapsed = Math.round(performance.now() - t0);
  const rawBytes = Buffer.byteLength(standaloneCode, 'utf8');
  const gzBytes = gzipSync(standaloneCode).length;

  console.log(`\nCopi build completed in ${elapsed}ms:`);
  console.log(`  - dist/standalone/copi.min.js     ${fmtKb(rawBytes)} (gzip ${fmtKb(gzBytes)})`);
  console.log(`  - dist/userscript/copi.user.js         ${fmtKb(Buffer.byteLength(USERSCRIPT_HEADER + userCode, 'utf8'))}`);
  console.log(`  - dist/userscript/copi.via.user.js     ${fmtKb(Buffer.byteLength(viaCode, 'utf8'))} (@grant none)`);
  console.log(`  - dist/userscript/copi.via-loader.user.js (<1 KB)`);
  console.log(`  - dist/bookmarklet/bookmarklet.html`);
  console.log(`  - dist/extension-chrome/          (Chromium MV3)`);
  console.log(`  - dist/extension-firefox/         (Firefox MV3)\n`);
}

if (import.meta.main) {
  runBuild().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
