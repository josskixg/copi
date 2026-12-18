import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');
const PKG = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as { version: string };
const VERSION = PKG.version;

const REPO_URL = 'https://github.com/josskixg/copi';
const PAGES_BASE_URL = 'https://josskixg.github.io/copi';
const USERSCRIPT_DOWNLOAD_URL = `${REPO_URL}/releases/latest/download/copi.user.js`;
const DEFAULT_STANDALONE_URL = `${PAGES_BASE_URL}/copi.min.js`;

const USERSCRIPT_HEADER = `// ==UserScript==
// @name         Copi — Cookie Pookie
// @namespace    ${REPO_URL}
// @version      ${VERSION}
// @description  OP Cookie, Storage, IndexedDB, Live Watcher, JWT Decoder & Session Vault (Tampermonkey / Violentmonkey)
// @author       josskixg
// @run-at       document-end
// @match        https://*/*
// @match        http://*/*
// @grant        GM_cookie
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @downloadURL  ${USERSCRIPT_DOWNLOAD_URL}
// @updateURL    ${USERSCRIPT_DOWNLOAD_URL}
// ==/UserScript==

`;

const VIA_USERSCRIPT_HEADER = `// ==UserScript==
// @name         Copi — Cookie Pookie (Via)
// @namespace    https://viayoo.com/copi
// @version      ${VERSION}
// @description  Cookie, Storage, IndexedDB, Live Watcher, JWT Decoder & Session Vault for Via Browser
// @author       josskixg
// @run-at       document-end
// @match        https://*/*
// @match        http://*/*
// @grant        none
// ==/UserScript==

`;

const VIA_LOADER_USERSCRIPT = `${VIA_USERSCRIPT_HEADER}(function() {
  'use strict';
  if (window.__COPI__) return;
  var s = document.createElement('script');
  s.src = '${DEFAULT_STANDALONE_URL}?v=${VERSION}';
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
      __COPI_VERSION__: JSON.stringify(VERSION),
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
  const inlineCode = `javascript:${encodeURIComponent(standaloneJs)}`;
  const rawBytes = Buffer.byteLength(standaloneJs, 'utf8');
  const gzipBytes = gzipSync(standaloneJs).length;
  const inlineBytes = Buffer.byteLength(inlineCode, 'utf8');

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Copi (Cookie Pookie) — Bookmarklet &amp; Via Browser Generator</title>
  <link rel="icon" href="./favicon.ico" sizes="48x48" />
  <link rel="icon" href="./favicon.svg" type="image/svg+xml" />
  <link rel="icon" href="./favicon-32.png" sizes="32x32" type="image/png" />
  <link rel="apple-touch-icon" href="./apple-touch-icon.png" />
  <link rel="manifest" href="./site.webmanifest" />
  <meta name="theme-color" content="#141311" />
  <style>
    :root {
      --md-surface: #141311;
      --md-surface-container: #211f1c;
      --md-surface-container-high: #2b2824;
      --md-surface-container-lowest: #0e0d0b;
      --md-on-surface: #e8e1d9;
      --md-on-surface-variant: #cbc2b6;
      --md-on-surface-muted: #9a9085;
      --md-outline: #948a7e;
      --md-outline-variant: #4a433b;
      --md-primary: #ffb96e;
      --md-on-primary: #4a2800;
      --md-secondary-container: #55422d;
      --md-on-secondary-container: #fcddc0;
      --md-mono: ui-monospace, "Cascadia Code", SFMono-Regular, Menlo, Consolas, monospace;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 20px 56px;
      background: var(--md-surface);
      color: var(--md-on-surface);
      font-family: "Google Sans", "Segoe UI", system-ui, -apple-system, sans-serif;
      line-height: 1.5;
      -webkit-font-smoothing: antialiased;
    }
    .wrap { max-width: 820px; margin: 0 auto; }
    h1 {
      margin: 0 0 6px;
      font-size: 28px;
      font-weight: 600;
      letter-spacing: -0.02em;
      color: var(--md-on-surface);
    }
    .sub { color: var(--md-on-surface-variant); margin: 0 0 20px; font-size: 14px; }
    .card {
      background: var(--md-surface-container);
      border: 1px solid transparent;
      box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08);
      border-radius: 20px;
      padding: 20px;
      margin-bottom: 16px;
    }
    .card h2 { margin: 0 0 8px; font-size: 16px; font-weight: 600; color: var(--md-on-surface); }
    .meta { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; }
    .pill {
      padding: 4px 12px;
      border-radius: 9999px;
      font-size: 12px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      font-family: var(--md-mono);
      background: var(--md-secondary-container);
      color: var(--md-on-secondary-container);
    }
    input, textarea {
      width: 100%;
      background: var(--md-surface-container-lowest);
      color: var(--md-on-surface);
      border: 1px solid var(--md-outline);
      border-radius: 10px;
      padding: 10px 12px;
      font-family: var(--md-mono);
      font-size: 12px;
      caret-color: var(--md-primary);
      outline: none;
    }
    input:focus, textarea:focus { border-color: var(--md-primary); box-shadow: 0 0 0 1px var(--md-primary); }
    textarea { min-height: 92px; margin-top: 10px; resize: vertical; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; align-items: center; }
    button, a.btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 40px;
      padding: 0 18px;
      border-radius: 9999px;
      border: 1px solid var(--md-outline-variant);
      background: var(--md-surface-container-high);
      color: var(--md-on-surface);
      font-family: inherit;
      font-weight: 500;
      font-size: 13px;
      cursor: pointer;
      text-decoration: none;
      -webkit-tap-highlight-color: transparent;
      transition: background-color 120ms ease, filter 120ms ease;
    }
    @media (hover: hover) {
      button:hover, a.btn:hover { background: #36332e; border-color: var(--md-outline); }
      button.primary:hover, a.btn.primary:hover { background: var(--md-primary); filter: brightness(1.06); }
    }
    button.primary, a.btn.primary {
      background: var(--md-primary);
      color: var(--md-on-primary);
      border-color: transparent;
      font-weight: 600;
    }
    ol { padding-left: 20px; color: var(--md-on-surface-variant); font-size: 13.5px; }
    li { margin-bottom: 6px; }
    .note { font-size: 12.5px; color: var(--md-on-surface-muted); margin-top: 8px; margin-bottom: 10px; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Copi — Cookie Pookie</h1>
    <p class="sub">Generator Bookmarklet (Desktop &amp; Via Browser Android) + Panduan Pasang Userscript &amp; Extension MV3.</p>

    <div class="meta">
      <span class="pill">copi.min.js: ${fmtKb(rawBytes)}</span>
      <span class="pill">gzip: ${fmtKb(gzipBytes)}</span>
      <span class="pill">inline URI: ${fmtKb(inlineBytes)}</span>
    </div>

    <div class="card">
      <h2>1. Loader Bookmarklet (Direkomendasikan untuk Via Browser &amp; Auto-Update)</h2>
      <p class="note">Masukkan URL tempat kamu meng-host <code>copi.min.js</code> (default: GitHub Pages publik, atau URL dev lokal seperti <code>http://localhost:PORT/dist/standalone/copi.min.js</code>):</p>
      <input id="hostUrl" value="${DEFAULT_STANDALONE_URL}" />
      <textarea id="loaderOut" readonly></textarea>
      <div class="row">
        <a id="dragLoader" class="btn primary" href="#">Drag ke Bookmarks Bar: Copi</a>
        <button id="copyLoader" class="primary" type="button">Copy Loader Bookmarklet</button>
      </div>
      <p class="note">Jika situs memblokir script eksternal (strict CSP), gunakan <code>copi.via.user.js</code> lewat <b>Via Browser → Settings → Scripts</b> atau pasang Extension MV3.</p>
    </div>

    <div class="card">
      <h2>2. Inline Self-Contained Bookmarklet (100% Offline)</h2>
      <p class="note">Seluruh kode Copi ada di dalam URL bookmark tanpa butuh internet/hosting. Catatan: sebagian browser HP membatasi panjang URL bookmark (~64KB–100KB).</p>
      <textarea id="inlineOut" readonly></textarea>
      <div class="row">
        <a id="dragInline" class="btn" href="#">Drag: Copi (Inline)</a>
        <button id="copyInline" type="button">Copy Inline Bookmarklet</button>
      </div>
    </div>

    <div class="card">
      <h2>3. Cara Pakai di Via Browser (Android)</h2>
      <ol>
        <li><b>Mode Bookmarklet:</b> Copy kode Loader di atas → buka Via Browser → buat Bookmark baru → tempel di kolom URL. Buka situs target, ketik nama bookmark di address bar lalu tap untuk memunculkan Copi.</li>
        <li><b>Mode Userscript Via Browser (Paling stabil, format resmi @grant none):</b> Buka/import <code>${PAGES_BASE_URL}/copi.via.user.js</code> (self-contained, tahan CSP) atau <code>${PAGES_BASE_URL}/copi.via-loader.user.js</code> (ringan &lt;1 KB) lewat <b>Via → Settings → Scripts</b>. Untuk Tampermonkey/Violentmonkey desktop pakai <code>copi.user.js</code>.</li>
        <li><b>Mode Extension (God Mode HttpOnly + Lintas Domain):</b> Muat folder <code>dist/extension-chrome</code> di Chrome/Edge/Brave/Kiwi/Mises, atau <code>dist/extension-firefox</code> di Firefox.</li>
      </ol>
    </div>
  </div>

  <script>
    const INLINE_URI = ${JSON.stringify(inlineCode)};
    const hostInput = document.getElementById('hostUrl');
    const loaderOut = document.getElementById('loaderOut');
    const dragLoader = document.getElementById('dragLoader');
    const inlineOut = document.getElementById('inlineOut');
    const dragInline = document.getElementById('dragInline');

    function updateLoader() {
      const url = hostInput.value.trim();
      const snippet = "javascript:(()=>{if(window.__COPI__){window.__COPI__.toggle();return;}const s=document.createElement('script');s.src=" + JSON.stringify(url) + "+'?t='+Date.now();s.onerror=()=>alert('Copi gagal dimuat (kemungkinan terblokir CSP). Gunakan copi.via.user.js di Via Scripts atau Extension.');document.head.appendChild(s);})();";
      loaderOut.value = snippet;
      dragLoader.href = snippet;
    }

    hostInput.addEventListener('input', updateLoader);
    updateLoader();

    inlineOut.value = INLINE_URI;
    dragInline.href = INLINE_URI;

    document.getElementById('copyLoader').onclick = () => {
      navigator.clipboard.writeText(loaderOut.value).then(() => alert('Loader bookmarklet disalin!'));
    };
    document.getElementById('copyInline').onclick = () => {
      navigator.clipboard.writeText(inlineOut.value).then(() => alert('Inline bookmarklet disalin!'));
    };
  </script>
</body>
</html>`;
}

export async function runBuild() {
  const t0 = performance.now();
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

  // 3. Bookmarklet artifacts
  const defaultLoader = `javascript:(()=>{if(window.__COPI__){window.__COPI__.toggle();return;}const s=document.createElement('script');s.src='${DEFAULT_STANDALONE_URL}?t='+Date.now();document.head.appendChild(s);})();`;
  writeFileSync(join(bookmarkletDir, 'loader.txt'), defaultLoader, 'utf8');
  writeFileSync(join(bookmarkletDir, 'inline.txt'), `javascript:${encodeURIComponent(standaloneCode)}`, 'utf8');
  writeFileSync(join(bookmarkletDir, 'bookmarklet.html'), buildBookmarkletPage(standaloneCode), 'utf8');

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
