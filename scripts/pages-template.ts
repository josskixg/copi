import { gzipSync } from 'node:zlib';
import { buildPagesClientScript } from './pages-client';
import { PAGES_MODULES_HTML } from './pages-modules';
import { PAGES_CSS_BASE } from './pages-styles-base';
import { PAGES_CSS_SECTIONS } from './pages-styles-sections';

export interface PagesTemplateOptions {
  version: string;
  repoUrl: string;
  pagesBaseUrl: string;
  standaloneJs: string;
}

function fmtKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(2)} KB`;
}

export function buildPagesHtml(opts: PagesTemplateOptions): string {
  const { version, repoUrl, pagesBaseUrl, standaloneJs } = opts;
  const defaultStandaloneUrl = `${pagesBaseUrl}/copi.min.js`;
  const inlineCode = `javascript:${encodeURIComponent(standaloneJs)}`;
  const rawBytes = Buffer.byteLength(standaloneJs, 'utf8');
  const gzipBytes = gzipSync(standaloneJs).length;
  const inlineBytes = Buffer.byteLength(inlineCode, 'utf8');
  const releasesLatestUrl = `${repoUrl}/releases/latest`;
  const rawKb = fmtKb(rawBytes);
  const gzipKb = fmtKb(gzipBytes);

  return `<!DOCTYPE html>
<html lang="id" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Copi (Cookie Pookie) v${version}: Universal Cookie, Storage &amp; DevTools</title>
  <meta name="description" content="Free open-source cookie manager and lightweight DevTools for Chrome, Firefox, Via Browser Android, Tampermonkey, and Bookmarklet. Inspect HttpOnly cookies, multi-format Copy All, storage, IndexedDB, live watcher, JWT workbench, AES-256-GCM session vault, and network replay." />
  <meta name="keywords" content="cookie manager, cookie editor, httponly cookie viewer, via browser userscript, tampermonkey cookie, localstorage manager, jwt decoder, session vault, chrome extension mv3, firefox extension, eruda alternative, copi, cookie pookie" />
  <meta name="author" content="josskixg" />
  <meta name="robots" content="index, follow" />
  <link rel="canonical" href="${pagesBaseUrl}/" />
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="Copi (Cookie Pookie)" />
  <meta property="og:url" content="${pagesBaseUrl}/" />
  <meta property="og:locale" content="id_ID" />
  <meta property="og:locale:alternate" content="en_US" />
  <meta property="og:title" content="Copi (Cookie Pookie) v${version}: Universal Cookie, Storage &amp; DevTools" />
  <meta property="og:description" content="Universal Cookie, Storage, IndexedDB, Live Watcher, JWT Workbench &amp; AES-256-GCM Session Vault for MV3 Extensions, Via Browser, Userscript &amp; Bookmarklet." />
  <meta property="og:image" content="${pagesBaseUrl}/social-preview.png" />
  <meta property="og:image:width" content="1280" />
  <meta property="og:image:height" content="640" />
  <meta property="og:image:alt" content="Copi (Cookie Pookie) universal cookie and storage DevTools preview" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="Copi (Cookie Pookie) v${version}: Universal Cookie &amp; Storage DevTools" />
  <meta name="twitter:description" content="Open-source cookie manager, HttpOnly webRequest viewer, multi-format Copy All, JWT workbench, and session vault for desktop and Android." />
  <meta name="twitter:image" content="${pagesBaseUrl}/social-preview.png" />
  <meta name="twitter:image:alt" content="Copi (Cookie Pookie) preview banner" />
  <script type="application/ld+json">
    ${JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'SoftwareApplication',
      name: 'Copi (Cookie Pookie)',
      alternateName: 'Cookie Pookie',
      softwareVersion: version,
      applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Windows, macOS, Linux, Android',
      browserRequirements: 'Chromium, Firefox, Via Browser',
      description: 'Open-source universal cookie manager, HttpOnly inspector, storage/IndexedDB editor, JWT workbench, AES-256-GCM session vault, and lightweight DevTools.',
      url: `${pagesBaseUrl}/`,
      codeRepository: repoUrl,
      downloadUrl: releasesLatestUrl,
      image: `${pagesBaseUrl}/social-preview.png`,
      license: 'https://opensource.org/licenses/MIT',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      author: { '@type': 'Person', name: 'josskixg', url: 'https://github.com/josskixg' },
    })}
  </script>
  <link rel="icon" href="./favicon.ico" sizes="48x48" />
  <link rel="icon" href="./favicon.svg" type="image/svg+xml" />
  <link rel="icon" href="./favicon-32.png" sizes="32x32" type="image/png" />
  <link rel="apple-touch-icon" href="./apple-touch-icon.png" />
  <link rel="manifest" href="./site.webmanifest" />
  <meta name="theme-color" id="metaThemeColor" content="#141311" />
  <script>
    try {
      var savedT = localStorage.getItem('copi_theme') || localStorage.getItem('copi_pages_theme');
      if (savedT === 'light' || savedT === 'dark') {
        document.documentElement.setAttribute('data-theme', savedT);
      }
      var savedL = localStorage.getItem('copi_pages_lang');
      if (savedL === 'en' || savedL === 'id') {
        document.documentElement.setAttribute('lang', savedL);
      }
    } catch (e) {}
  </script>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@600;700;800&family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet" />
  <style>
${PAGES_CSS_BASE}

${PAGES_CSS_SECTIONS}
  </style>
</head>
<body>
  <header class="topbar">
    <div class="container topbar-inner">
      <a class="brand" href="#top">
        <img src="./favicon.svg" alt="Copi logo" width="28" height="28" />
        <span>copi</span>
        <span class="brand-ver">v${version}</span>
      </a>
      <nav class="nav" aria-label="Navigasi utama">
        <a href="#runtime" data-i18n="nav_runtime">Runtime</a>
        <a href="#modules" data-i18n="nav_modules">8 Modul</a>
        <a href="#bookmarklet" data-i18n="nav_bookmarklet">Bookmarklet</a>
        <a href="#install" data-i18n="nav_install">Cara Pasang</a>
      </nav>
      <div class="top-actions">
        <button id="langBtn" class="lang-btn" type="button" aria-label="Switch language between Indonesian and English" title="ID / EN">ID</button>
        <button id="themeBtn" class="icon-btn" type="button" aria-label="Ganti tema terang atau gelap" title="Ganti tema">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4"></circle>
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path>
          </svg>
        </button>
        <a class="btn primary sm" href="${releasesLatestUrl}">Releases</a>
      </div>
    </div>
    <nav class="container mobile-nav" aria-label="Navigasi bagian">
      <a href="#runtime" data-i18n="nav_runtime">Runtime</a>
      <a href="#modules" data-i18n="nav_modules">8 Modul</a>
      <a href="#bookmarklet" data-i18n="nav_bookmarklet">Bookmarklet</a>
      <a href="#install" data-i18n="nav_install">Cara Pasang</a>
    </nav>
  </header>

  <main id="top">
    <div class="container">
      <div class="hero">
        <div>
          <h1 class="hero-title" data-i18n="hero_title">Cookie, Storage &amp; Session DevTools tanpa kompromi.</h1>
          <p class="hero-lead" data-i18n="hero_lead">
            Satu codebase untuk <b>Extension MV3</b> (Chrome &amp; Firefox), <b>Userscript Via Browser</b>, <b>Tampermonkey</b>, dan <b>Bookmarklet</b>. Salin per baris atau semua cookie, <code>localStorage</code>, dan <code>sessionStorage</code> dalam satu klik, rapi di HP dengan detail panel yang bisa di-minimize, plus JWT workbench, replay cURL, dan export <code>.har</code>.
          </p>
          <div class="hero-cta">
            <a class="btn primary" href="${releasesLatestUrl}" data-i18n="cta_release">Unduh Rilis v${version}</a>
            <a class="btn" href="#bookmarklet" data-i18n="cta_bookmarklet">Generator Bookmarklet</a>
            <a class="btn" href="#modules" data-i18n="cta_modules">Jelajahi 8 Modul</a>
          </div>
          <div class="hero-specs">
            <span><b>${gzipKb}</b> gzip bundle</span>
            <span data-i18n="spec_tabs"><b>8</b> tab kerja</span>
            <span data-i18n="spec_exports"><b>11</b> format export</span>
            <span data-i18n="spec_vault"><b>AES-256-GCM</b> &amp; <code>copi1:</code> share</span>
            <span data-i18n="spec_copy"><b>Copy per baris</b> &amp; Copy All</span>
          </div>
        </div>

        <div class="workbench" aria-label="Preview interaktif antarmuka Copi">
          <div class="wb-bar">
            <span class="wb-brand">
              <img src="./favicon.svg" alt="" width="18" height="18" />
              Copi
            </span>
            <span class="wb-mode">GOD MODE</span>
            <button id="wbMaskBtn" class="wb-mask-btn" type="button" aria-pressed="false">
              Mask Secrets
            </button>
          </div>
          <div class="wb-tabs" role="tablist" aria-label="Simulasi tab Copi">
            <button class="wb-tab" role="tab" aria-selected="true" data-wb="cookies">Cookies</button>
            <button class="wb-tab" role="tab" aria-selected="false" data-wb="storage">Storage</button>
            <button class="wb-tab" role="tab" aria-selected="false" data-wb="watcher">Watcher</button>
            <button class="wb-tab" role="tab" aria-selected="false" data-wb="tokens">Tokens</button>
            <button class="wb-tab" role="tab" aria-selected="false" data-wb="vault">Vault</button>
            <button class="wb-tab" role="tab" aria-selected="false" data-wb="network">Network</button>
            <button class="wb-tab" role="tab" aria-selected="false" data-wb="console">Console</button>
            <button class="wb-tab" role="tab" aria-selected="false" data-wb="tools">Tools</button>
          </div>
          <div id="wbBody" class="wb-body" role="tabpanel"></div>
        </div>
      </div>
    </div>

    <section id="runtime">
      <div class="container">
        <div class="sec-head">
          <h2 class="sec-title" data-i18n="rt_title">Satu codebase, empat mode runtime otomatis</h2>
          <p class="sec-desc" data-i18n="rt_desc">Copi mendeteksi lingkungan saat dijalankan lalu menyalakan adapter yang sesuai: dari akses penuh <code>chrome.cookies</code> di extension hingga mode ringan <code>@grant none</code> di Via Browser Android.</p>
        </div>

        <div class="table-wrap" data-i18n="rt_table">
          <table>
            <thead>
              <tr>
                <th>Kemampuan</th>
                <th>Extension MV3<br />(Chrome &amp; Firefox)</th>
                <th>Userscript<br />(Tampermonkey)</th>
                <th>Via Browser<br />(<code>copi.via.user.js</code>)</th>
                <th>Standalone /<br />Bookmarklet</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><b>Cookie <code>HttpOnly</code> &amp; lintas domain</b></td>
                <td class="yes">Ya (Full + Dashboard Tab)</td>
                <td class="partial">Via <code>GM_cookie</code></td>
                <td class="no">Origin aktif saja</td>
                <td class="no">Origin aktif saja</td>
              </tr>
              <tr>
                <td><b>Storage lintas tab terbuka</b></td>
                <td class="yes">Ya (Popup &amp; Dashboard)</td>
                <td class="no">Tab aktif saja</td>
                <td class="no">Tab aktif saja</td>
                <td class="no">Tab aktif saja</td>
              </tr>
              <tr>
                <td><b>Copy All JSON / Import cepat</b></td>
                <td class="yes">Ya (Cookies, Storage, Cache)</td>
                <td class="yes">Ya</td>
                <td class="yes">Ya</td>
                <td class="yes">Ya</td>
              </tr>
              <tr>
                <td><b>Tahan strict CSP situs</b></td>
                <td class="yes">Ya</td>
                <td class="yes">Ya</td>
                <td class="yes">Ya (self-contained)</td>
                <td class="partial">Inline saja (loader terblokir)</td>
              </tr>
              <tr>
                <td><b>Kontrol sentuh mobile &amp; bottom-sheet</b></td>
                <td class="yes">Kiwi / Mises / Firefox</td>
                <td class="yes">Ya</td>
                <td class="yes">Resize 28-96 vh + tap 3 jari</td>
                <td class="yes">Resize 28-96 vh</td>
              </tr>
              <tr>
                <td><b>Ukuran artefak build v${version}</b></td>
                <td>ZIP Chrome / Firefox</td>
                <td><code>copi.user.js</code></td>
                <td><code>&lt;1 KB</code> loader / self-contained</td>
                <td><code>${rawKb}</code> (${gzipKb} gz)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

${PAGES_MODULES_HTML}

    <section id="bookmarklet">
      <div class="container">
        <div class="sec-head">
          <h2 class="sec-title" data-i18n="bm_title">Generator Bookmarklet Interaktif</h2>
          <p class="sec-desc" data-i18n="bm_desc">Gunakan mode Loader agar bookmark tetap pendek dan selalu mengambil versi terbaru, atau mode Inline untuk penggunaan 100% offline.</p>
        </div>

        <div class="pill-row">
          <span class="metric-pill">copi.min.js: ${rawKb}</span>
          <span class="metric-pill">gzip: ${gzipKb}</span>
          <span class="metric-pill">inline URI: ${fmtKb(inlineBytes)}</span>
        </div>

        <div class="gen-grid">
          <div class="gen-box">
            <h3 data-i18n="bm_l_h">Loader Bookmarklet (Direkomendasikan)</h3>
            <p data-i18n="bm_l_p">Tempel URL tempat <code>copi.min.js</code> di-host (default GitHub Pages publik, atau server lokal seperti <code>http://localhost:8080/dist/standalone/copi.min.js</code>).</p>
            <input id="hostUrl" type="text" value="${defaultStandaloneUrl}" aria-label="URL host copi.min.js" />
            <textarea id="loaderOut" readonly aria-label="Kode Loader Bookmarklet"></textarea>
            <div class="btn-row">
              <a id="dragLoader" class="btn primary sm" href="#">Drag: Copi</a>
              <button id="copyLoader" class="btn sm" type="button">Copy Loader</button>
            </div>
          </div>

          <div class="gen-box">
            <h3 data-i18n="bm_i_h">Inline Self-Contained (Offline)</h3>
            <p data-i18n="bm_i_p">Seluruh kode Copi dibungkus di dalam URL bookmark. Catatan: sebagian browser HP membatasi panjang bookmark (sekitar 64-100 KB), jadi untuk Android lebih disarankan Userscript Via.</p>
            <textarea id="inlineOut" readonly style="min-height: 146px;" aria-label="Kode Inline Bookmarklet"></textarea>
            <div class="btn-row">
              <a id="dragInline" class="btn sm" href="#">Drag: Copi (Inline)</a>
              <button id="copyInline" class="btn sm" type="button">Copy Inline</button>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="install">
      <div class="container">
        <div class="sec-head">
          <h2 class="sec-title" data-i18n="in_title">Cara pasang di semua browser</h2>
          <p class="sec-desc" data-i18n="in_desc">Pilih mode sesuai perangkat yang kamu pakai. Untuk debug di HP Android, <b>Via Browser Userscript</b> paling stabil dan tahan CSP (loader otomatis auto-update tiap 5 menit).</p>
        </div>

        <div class="install-grid">
          <div class="install-block highlight">
            <h3 data-i18n="in_via_h">Via Browser (Android): Userscript</h3>
            <ol data-i18n="in_via_ol">
              <li>Salin URL di bawah, lalu impor melalui <b>Via → Settings → Scripts → Add (+)</b>.</li>
              <li>Gunakan <b><code>copi.via.user.js</code></b> (self-contained, <code>@grant none</code>, tahan CSP) atau <b><code>copi.via-loader.user.js</code></b> (&lt;1 KB jika paste buffer Via terbatas).</li>
              <li>Seret garis atas bottom-sheet (28-96 vh) untuk memperbesar/memperkecil, tap garis atau ikon panah di header untuk toggle 48↔95 vh, atau seret ke bawah 20 vh untuk minimize.</li>
            </ol>
            <div class="url-bar">
              <span>${pagesBaseUrl}/copi.via.user.js</span>
              <button class="btn sm" type="button" data-copy="${pagesBaseUrl}/copi.via.user.js">Copy</button>
            </div>
            <div class="url-bar">
              <span>${pagesBaseUrl}/copi.via-loader.user.js</span>
              <button class="btn sm" type="button" data-copy="${pagesBaseUrl}/copi.via-loader.user.js">Copy</button>
            </div>
          </div>

          <div class="install-block">
            <h3 data-i18n="in_ch_h">Chrome, Edge, Brave, Kiwi &amp; Mises (MV3)</h3>
            <ol data-i18n="in_ch_ol">
              <li>Unduh <code>copi-extension-chrome-v${version}.zip</code> dari halaman Releases lalu ekstrak foldernya.</li>
              <li>Buka <code>chrome://extensions</code> dan aktifkan <b>Developer mode</b>.</li>
              <li>Klik <b>Load unpacked</b> lalu pilih folder hasil ekstrak. Gunakan <b>Popup</b>, <b>In-Page Overlay</b>, atau <b>Full Dashboard Tab</b>.</li>
            </ol>
            <a class="btn sm" href="${releasesLatestUrl}" data-i18n="in_open_rel">Buka GitHub Releases</a>
          </div>

          <div class="install-block">
            <h3 data-i18n="in_ff_h">Firefox Desktop &amp; Android (MV3)</h3>
            <ol data-i18n="in_ff_ol">
              <li>Unduh <code>copi-extension-firefox-v${version}.zip</code> dari halaman Releases.</li>
              <li>Buka <code>about:debugging</code> → <b>This Firefox</b> → <b>Load Temporary Add-on</b>.</li>
              <li>Pilih <code>manifest.json</code> dari folder hasil ekstrak untuk akses <code>browser.cookies</code> penuh.</li>
            </ol>
          </div>

          <div class="install-block">
            <h3 data-i18n="in_tm_h">Tampermonkey &amp; Violentmonkey</h3>
            <ol data-i18n="in_tm_ol">
              <li>Buka tautan <code>copi.user.js</code> untuk memasang versi ber-grant <code>GM_cookie</code> dan auto-update URL.</li>
              <li>Akses lewat menu ekstensi Userscript, tekan <code>Alt+Shift+C</code>, atau tap <b>3 jari</b> di layar sentuh.</li>
            </ol>
            <div class="url-bar">
              <span>${pagesBaseUrl}/copi.user.js</span>
              <button class="btn sm" type="button" data-copy="${pagesBaseUrl}/copi.user.js">Copy</button>
            </div>
          </div>
        </div>
      </div>
    </section>
  </main>

  <footer>
    <div class="container footer-inner">
      <span data-i18n="footer_copy"><b>Copi (Cookie Pookie)</b> v${version}, Lisensi MIT, josskixg</span>
      <div class="footer-links">
        <a href="${repoUrl}">GitHub Repo</a>
        <a href="${releasesLatestUrl}">Releases</a>
        <a href="./copi.min.js">copi.min.js</a>
        <a href="./copi.via.user.js">copi.via.user.js</a>
      </div>
    </div>
  </footer>

  <script>
${buildPagesClientScript({ version, inlineCode, rawKb, gzipKb })}
  </script>
</body>
</html>`;
}
