import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const ROOT = process.cwd();
const DIST = join(ROOT, 'dist');

const USERSCRIPT_HEADER = `// ==UserScript==
// @name         Copi — Cookie Pookie
// @namespace    https://copi.cookiepookie.local
// @version      1.0.0
// @description  OP Cookie, Storage, IndexedDB, Live Watcher, JWT Decoder & Session Vault (Via Browser / Tampermonkey / Violentmonkey)
// @match        *://*/*
// @grant        GM_cookie
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @run-at       document-idle
// ==/UserScript==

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
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px 16px 48px;
      background: #0c0d11;
      color: #f3f4f8;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif;
      line-height: 1.5;
    }
    .wrap { max-width: 820px; margin: 0 auto; }
    h1 {
      margin: 0 0 6px;
      font-size: 26px;
      color: #f5a65b;
    }
    .sub { color: #9ea6ba; margin: 0 0 22px; font-size: 14px; }
    .card {
      background: #13151d;
      border: 1px solid rgba(255,255,255,0.09);
      border-radius: 14px;
      padding: 18px;
      margin-bottom: 16px;
    }
    .card h2 { margin: 0 0 8px; font-size: 16px; color: #f5a65b; }
    .meta { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
    .pill {
      padding: 3px 10px;
      border-radius: 99px;
      font-size: 12px;
      font-family: ui-monospace, monospace;
      background: rgba(245,166,91,0.14);
      color: #f5a65b;
    }
    input, textarea {
      width: 100%;
      background: #0c0d11;
      color: #f3f4f8;
      border: 1px solid rgba(255,255,255,0.14);
      border-radius: 9px;
      padding: 10px 12px;
      font-family: ui-monospace, monospace;
      font-size: 12px;
    }
    textarea { min-height: 92px; margin-top: 8px; resize: vertical; }
    .row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 10px; align-items: center; }
    button, a.btn {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 8px 14px;
      border-radius: 9px;
      border: 1px solid rgba(255,255,255,0.14);
      background: #202431;
      color: #f3f4f8;
      font-weight: 700;
      font-size: 13px;
      cursor: pointer;
      text-decoration: none;
    }
    button.primary, a.btn.primary {
      background: linear-gradient(135deg, #f5a65b 0%, #f472b6 100%);
      color: #111;
      border: none;
    }
    ol { padding-left: 20px; color: #c4cbd9; font-size: 13.5px; }
    li { margin-bottom: 6px; }
    .note { font-size: 12px; color: #9ea6ba; margin-top: 8px; }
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
      <p class="note">Masukkan URL tempat kamu meng-host <code>copi.min.js</code> (misal GitHub Pages, Cloudflare Pages, jsDelivr, atau server lokal):</p>
      <input id="hostUrl" value="http://localhost:4173/dist/standalone/copi.min.js" />
      <textarea id="loaderOut" readonly></textarea>
      <div class="row">
        <a id="dragLoader" class="btn primary" href="#">Drag ke Bookmarks Bar: Copi</a>
        <button id="copyLoader" class="primary" type="button">Copy Loader Bookmarklet</button>
      </div>
      <p class="note">Jika situs memblokir script eksternal (strict CSP), gunakan <code>copi.user.js</code> lewat <b>Via Browser → Settings → Scripts</b> atau pasang Extension MV3.</p>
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
        <li><b>Mode Userscript (Anti-CSP, paling stabil di Via):</b> Buka <code>dist/userscript/copi.user.js</code> → masuk ke <b>Via → Settings → Scripts → Add (+)</b> → tempel skripnya. Tombol Copi mengambang akan muncul otomatis (atau tap 3 jari bersamaan).</li>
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
      const snippet = "javascript:(()=>{if(window.__COPI__){window.__COPI__.toggle();return;}const s=document.createElement('script');s.src=" + JSON.stringify(url) + "+'?t='+Date.now();s.onerror=()=>alert('Copi gagal dimuat (kemungkinan terblokir CSP). Gunakan copi.user.js di Via Scripts atau Extension.');document.head.appendChild(s);})();";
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

  // 2. Userscript copi.user.js
  const userOut = await bundleFile(
    join(ROOT, 'src/entries/userscript.ts'),
    userscriptDir,
    'copi.user.js',
    'iife',
  );
  const userCode = await userOut.text();
  writeFileSync(join(userscriptDir, 'copi.user.js'), USERSCRIPT_HEADER + userCode, 'utf8');

  // 3. Bookmarklet artifacts
  const defaultLoader = `javascript:(()=>{if(window.__COPI__){window.__COPI__.toggle();return;}const s=document.createElement('script');s.src='http://localhost:4173/dist/standalone/copi.min.js?t='+Date.now();document.head.appendChild(s);})();`;
  writeFileSync(join(bookmarkletDir, 'loader.txt'), defaultLoader, 'utf8');
  writeFileSync(join(bookmarkletDir, 'inline.txt'), `javascript:${encodeURIComponent(standaloneCode)}`, 'utf8');
  writeFileSync(join(bookmarkletDir, 'bookmarklet.html'), buildBookmarkletPage(standaloneCode), 'utf8');

  // 4. Extension bundles (shared JS compiled once, copied to chrome & firefox dirs)
  await bundleFile(join(ROOT, 'src/entries/ext-background.ts'), chromeDir, 'background.js', 'esm');
  await bundleFile(join(ROOT, 'src/entries/ext-content.ts'), chromeDir, 'content.js', 'iife');
  await bundleFile(join(ROOT, 'src/entries/ext-dashboard.tsx'), chromeDir, 'dashboard.js', 'iife');

  // Copy HTML & generate crisp PNG icons
  for (const target of [
    { dir: chromeDir, manifest: 'manifest.chrome.json' },
    { dir: firefoxDir, manifest: 'manifest.firefox.json' },
  ]) {
    if (target.dir !== chromeDir) {
      cpSync(join(chromeDir, 'background.js'), join(target.dir, 'background.js'));
      cpSync(join(chromeDir, 'content.js'), join(target.dir, 'content.js'));
      cpSync(join(chromeDir, 'dashboard.js'), join(target.dir, 'dashboard.js'));
    }
    cpSync(join(ROOT, 'extension', target.manifest), join(target.dir, 'manifest.json'));
    cpSync(join(ROOT, 'extension/popup.html'), join(target.dir, 'popup.html'));
    cpSync(join(ROOT, 'extension/dashboard.html'), join(target.dir, 'dashboard.html'));

    cpSync(join(ROOT, 'extension/icons'), join(target.dir, 'icons'), { recursive: true });
  }

  const elapsed = Math.round(performance.now() - t0);
  const rawBytes = Buffer.byteLength(standaloneCode, 'utf8');
  const gzBytes = gzipSync(standaloneCode).length;

  console.log(`\nCopi build completed in ${elapsed}ms:`);
  console.log(`  - dist/standalone/copi.min.js     ${fmtKb(rawBytes)} (gzip ${fmtKb(gzBytes)})`);
  console.log(`  - dist/userscript/copi.user.js    ${fmtKb(Buffer.byteLength(USERSCRIPT_HEADER + userCode, 'utf8'))}`);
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
