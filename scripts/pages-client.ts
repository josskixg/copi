export interface PagesClientScriptOptions {
  version: string;
  inlineCode: string;
  rawKb: string;
  gzipKb: string;
}

export function buildPagesClientScript(opts: PagesClientScriptOptions): string {
  const { version, inlineCode, rawKb, gzipKb } = opts;
  return `    const INLINE_URI = ${JSON.stringify(inlineCode)};

    // Dual-language (ID default, EN switchable & persisted)
    const EN_DICT = {
      nav_runtime: 'Runtime',
      nav_modules: '8 Modules',
      nav_bookmarklet: 'Bookmarklet',
      nav_install: 'Install',
      hero_title: 'Cookie, Storage & Session DevTools without compromises.',
      hero_lead: 'One codebase for <b>MV3 Extensions</b> (Chrome &amp; Firefox), <b>Via Browser Userscript</b>, <b>Tampermonkey</b>, and <b>Bookmarklet</b>. Copy any single item or Copy All cookies, <code>localStorage</code>, and <code>sessionStorage</code> in one tap, with a collapsible mobile detail pane, JWT workbench, cURL replay, and <code>.har</code> export.',
      cta_release: 'Download v${version}',
      cta_bookmarklet: 'Bookmarklet Generator',
      cta_modules: 'Explore 8 Modules',
      spec_tabs: '<b>8</b> working tabs',
      spec_exports: '<b>11</b> export formats',
      spec_vault: '<b>AES-256-GCM</b> &amp; <code>copi1:</code> share',
      spec_copy: '<b>Per-row</b> &amp; Copy All',
      rt_title: 'One codebase, four runtime adapters',
      rt_desc: 'Copi detects its host environment at startup and enables the right adapter: from full <code>chrome.cookies</code> access in the extension to lightweight <code>@grant none</code> in Via Browser Android.',
      mod_title: 'Deep dive into all 8 Extension modules',
      mod_desc: 'Every panel renders inside an isolated Shadow DOM so host CSS never breaks Copi. On phones, the detail pane can be minimized (Hide), split (Split), or maximized (Full) to keep lists roomy.',
      m1_name: 'Cookies & Security Audit',
      m1_sum: 'Cross-domain cookie manager with favorite key pinning, per-row Copy, Copy All JSON, <code>copi1:</code> Share string, inline Quick Import (including <code>Set-Cookie:</code>), and automatic security auditing.',
      m2_name: 'Storage, IndexedDB & Cache API',
      m2_sum: 'Four browser storage engines with favorite key pinning, key Rename &amp; Clone, local search, multi-select bulk copy/delete, per-row Copy, <code>copi1:</code> Share string, and full JSON import/export.',
      g1_t: 'Collapsible Detail & Safe-Area',
      g1_p: 'On mobile screens, the key list keeps full room by default. Tap a row to open detail, click <b>Hide</b> to collapse to a compact bar, or <b>Full</b> to focus. Bottom padding respects <code>env(safe-area-inset-bottom)</code>.',
      g2_t: 'Mask Secrets & Auto-Refresh',
      g2_p: 'One header button redacts cookies, storage, tokens, and Auto-Decoder output for safe screenshots (Copy still copies the raw value). <code>Auto</code>/<code>LIVE</code> refreshes every 2s only while visible.',
      g3_t: '<code>window.__COPI__</code> & Command Palette',
      g3_p: 'Press <code>Ctrl+K</code> to Copy All Cookies JSON, Storage, or Full Origin Bundle, or temporarily hide the floating button (restore on mobile with a 3-finger tap). Console helpers include <code>copyCookies()</code>, <code>copyLocal()</code>, and <code>copySession()</code>.',
      bm_title: 'Interactive Bookmarklet Generator',
      bm_desc: 'Use Loader mode to keep the bookmark short and always pull the latest build, or Inline mode for 100% offline use.',
      in_title: 'Install across every browser',
      in_desc: 'Pick the mode that fits your device. On Android, <b>Via Browser Userscript</b> is the most reliable and CSP-safe option (loader auto-updates every 5 minutes).',
      rt_table: '<table><thead><tr><th>Capability</th><th>Extension MV3<br />(Chrome &amp; Firefox)</th><th>Userscript<br />(Tampermonkey)</th><th>Via Browser<br />(<code>copi.via.user.js</code>)</th><th>Standalone /<br />Bookmarklet</th></tr></thead><tbody><tr><td><b><code>HttpOnly</code> &amp; cross-domain cookies</b></td><td class="yes">Yes (Full + Dashboard Tab)</td><td class="partial">Via <code>GM_cookie</code></td><td class="no">Active origin only</td><td class="no">Active origin only</td></tr><tr><td><b>Cross-tab storage</b></td><td class="yes">Yes (Popup &amp; Dashboard)</td><td class="no">Active tab only</td><td class="no">Active tab only</td><td class="no">Active tab only</td></tr><tr><td><b>Copy All JSON / Quick Import</b></td><td class="yes">Yes (Cookies, Storage, Cache)</td><td class="yes">Yes</td><td class="yes">Yes</td><td class="yes">Yes</td></tr><tr><td><b>Strict CSP resistant</b></td><td class="yes">Yes</td><td class="yes">Yes</td><td class="yes">Yes (self-contained)</td><td class="partial">Inline only (loader blocked)</td></tr><tr><td><b>Mobile touch &amp; bottom-sheet</b></td><td class="yes">Kiwi / Mises / Firefox</td><td class="yes">Yes</td><td class="yes">Resize 28-96 vh + 3-finger tap</td><td class="yes">Resize 28-96 vh</td></tr><tr><td><b>Build size v${version}</b></td><td>Chrome / Firefox ZIP</td><td><code>copi.user.js</code></td><td><code>&lt;1 KB</code> loader / self-contained</td><td><code>${rawKb}</code> (${gzipKb} gz)</td></tr></tbody></table>',
      m1_ul: '<li><b>Pin favorites, Copy All, Share &amp; Quick Import</b> <span>straight from the Cookies toolbar (EditThisCookie JSON, Netscape <code>cookies.txt</code>, <code>Cookie:</code>, multi-line <code>Set-Cookie:</code>, cURL, or <code>copi1:</code> share string) without switching to Vault.</span></li><li><b>Complete filters</b>: <span>All, <code>HttpOnly</code>, <code>Secure</code>, <code>JWT</code>, <code>&lt;24h</code> expiring soon, <code>Frozen</code>, and <code>Audit</code>.</span></li><li><b>Fast bulk &amp; edit actions</b>: <span><code>+30d</code>, <code>+Secure</code>, <code>SameSite</code> presets, expiry quick chips (<code>Session</code>/<code>+1h</code>/<code>+1d</code>/<code>+7d</code>/<code>+30d</code>/<code>+1y</code>), per-cookie <code>Set-Cookie</code> copy, and <code>Clear Expired</code>.</span></li><li><b>0-100 Audit &amp; <code>[Auto-Backup]</code></b>: <span>flags weak flags, 4 KB header limit, duplicates per domain, and auto-saves the last 3 snapshots before Clear.</span></li>',
      m2_ul: '<li><b>Pin, Rename, Clone, Copy All &amp; Share</b> <span>for <code>localStorage</code> and <code>sessionStorage</code>: pin favorite keys to the top, rename or clone any key in one click, and copy all as JSON, JS snippet, or <code>copi1:</code> string.</span></li><li><b>Quota meter &amp; Freeze key</b>: <span>~5 MB usage bar plus key locking so host scripts cannot overwrite values.</span></li><li><b>IndexedDB browser, Import &amp; Full DB Export</b>: <span>edit or <code>Put</code> JSON records (supports out-of-line keys), import JSON back, or export a store / full database.</span></li><li><b>Cache API inspector</b>: <span><b>Copy URLs</b> (every URL in the bucket), download <code>.json</code>, and remove stale buckets.</span></li>',
      m3_name: 'Live Watcher & Freeze Lock',
      m3_sum: 'See which script silently writes or deletes cookies and storage while the page runs.',
      m3_ul: '<li><b>Real-time <i>before → after</i> diff</b>: <span>monitors <code>document.cookie</code>, <code>localStorage</code>, and <code>sessionStorage</code> (plus <code>HttpOnly</code> events in Extension mode).</span></li><li><b>JS Caller Stack Trace</b>: <span>filters internal Copi frames so the first frame points straight to the target app.</span></li><li><b>Per-domain Freeze Lock</b>: <span>lock a key value or lock it absent so page scripts and <code>Set-Cookie</code> headers are blocked and logged.</span></li>',
      m4_name: 'Auto-Decoder, JWT Workbench & Token Scanner',
      m4_sum: 'Automatic token discovery across every browser surface plus a local JWT inspection and re-encoding workbench.',
      m4_ul: '<li><b>Strict UTF-8 Auto-Decoder</b>: <span>detects JWT, JSON, URL-encoded JSON, and Base64 without mojibake false positives.</span></li><li><b>JWT Workbench</b>: <span>live <code>exp</code> countdown, Copy Header/Payload, JSON editor, <code>Set alg: none</code>, and UTF-8 re-encode (labeled unsigned/unverified for local tests).</span></li><li><b>Cross-source Token Scanner</b>: <span>collects JWT, <code>Bearer</code>, <code>CSRF</code>, and API keys from cookies, storage, and network headers.</span></li>',
      m5_name: 'Session Vault, Flow Diff & Encryption',
      m5_sum: 'Switch accounts in one click, diff login/logout changes, and move bundles safely between phone and desktop.',
      m5_ul: '<li><b>Multi-account switcher</b>: <span>save full snapshots (cookies + <code>localStorage</code> + <code>sessionStorage</code>) and apply them back anytime.</span></li><li><b>Capture Flow Diff</b>: <span>click <b>Capture Flow</b>, perform actions on the site, then click <b>Show Flow Diff</b> to inspect every change.</span></li><li><b>11 Export formats, <code>copi1:</code> Share &amp; AES-256-GCM</b>: <span>Bundle <code>.copi.json</code>, EditThisCookie JSON, Netscape <code>cookies.txt</code>, <code>Cookie:</code>, <code>Set-Cookie:</code> headers, cURL, Python, Playwright, Puppeteer, Go, PowerShell, plus compact one-line <code>copi1:</code> / <code>copi1e:</code> share strings (gzip + WebCrypto <code>PBKDF2-SHA256</code>).</span></li><li><b>Load File &amp; validation preview</b>: <span>pick a file on phone or desktop; Copi counts detected entries or flags encryption before importing.</span></li>',
      m6_name: 'Network, WebSocket & Mock/Block',
      m6_sum: 'Inspect <code>fetch</code>, <code>XMLHttpRequest</code>, and <code>WebSocket</code> traffic without desktop DevTools.',
      m6_ul: '<li><b>Paste cURL → Edit &amp; Replay</b>: <span>paste any <code>curl</code> command to populate method, URL, JSON headers, and body inside the active session.</span></li><li><b>Export <code>.har</code> 1.2</b>: <span>save captured HTTP requests as standard HAR files for DevTools, Postman, or Charles.</span></li><li><b>Persistent Block / Mock rules</b>: <span>intercept <code>fetch</code> or <code>XHR</code> and return custom status/JSON; rules survive reloads in <code>CopiSettings</code>.</span></li>',
      m7_name: 'Console & Uncaught Errors',
      m7_sum: 'JavaScript REPL with runtime crash capture built for debugging on phones.',
      m7_ul: '<li><b>Captures <code>window.onerror</code> &amp; <code>unhandledrejection</code></b>: <span>records uncaught errors and failed Promises alongside <code>console.*</code>, cleanly unbound on uninstall.</span></li><li><b>Level filters &amp; search</b>: <span>filter <code>all</code>, <code>log</code>, <code>info</code>, <code>warn</code>, <code>error</code>, and <code>result</code>.</span></li><li><b>Copy &amp; export <code>.log</code></b>: <span>copy filtered lines or download a timestamped log file.</span></li>',
      m8_name: 'Tools, Diagnostic Report & Backup',
      m8_sum: 'Daily page utilities, one-click bug report generation, and full configuration backup.',
      m8_ul: '<li><b>Element Picker &amp; Copy Unlocker</b>: <span>tap any element to grab CSS selector, XPath, <code>outerHTML</code>, hide, or remove; unlock selection and right-click restrictions.</span></li><li><b>Quick Snippets &amp; Auto-Open Overlay per domain</b>: <span>save JS snippets, auto-run per domain, or enable <b>Auto-Open Overlay</b> so Copi opens automatically on selected sites in Extension mode.</span></li><li><b>Diagnostic Report (<code>.md</code> / <code>.json</code>)</b>: <span>bundles environment, cookie audit score, tokens (masked when Safe Share is ON), console errors, and failed HTTP requests.</span></li><li><b>Export / Import Settings</b>: <span>back up <code>protectedDomains</code>, <code>freezeRules</code>, <code>mockRules</code>, <code>snippets</code>, and UI preferences in one <code>.json</code> file.</span></li>',
      bm_l_h: 'Loader Bookmarklet (Recommended)',
      bm_l_p: 'Paste the URL hosting <code>copi.min.js</code> (defaults to GitHub Pages or your local dev server such as <code>http://localhost:8080/dist/standalone/copi.min.js</code>).',
      bm_i_h: 'Inline Self-Contained (Offline)',
      bm_i_p: 'Embeds all Copi code inside the bookmark URL. Note: mobile browsers often cap bookmark lengths (~64-100 KB), so Via Browser userscript is recommended on Android.',
      in_via_h: 'Via Browser (Android): Userscript',
      in_via_ol: '<li>Copy either URL below and import via <b>Via → Settings → Scripts → Add (+)</b>.</li><li>Use <b><code>copi.via.user.js</code></b> (self-contained, <code>@grant none</code>, CSP-safe) or <b><code>copi.via-loader.user.js</code></b> (&lt;1 KB, auto-refreshes every 5 minutes).</li><li>Drag the top sheet handle (28-96 vh) to resize, tap the handle or header expand button for 48↔95 vh, or drag below 20 vh to minimize.</li>',
      in_ch_h: 'Chrome, Edge, Brave, Kiwi & Mises (MV3)',
      in_ch_ol: '<li>Download <code>copi-extension-chrome-v${version}.zip</code> from Releases and extract it.</li><li>Open <code>chrome://extensions</code> and turn on <b>Developer mode</b>.</li><li>Click <b>Load unpacked</b> and pick the extracted folder. Use <b>Popup</b>, <b>In-Page Overlay</b>, or <b>Full Dashboard Tab</b>.</li>',
      in_ff_h: 'Firefox Desktop & Android (MV3)',
      in_ff_ol: '<li>Download <code>copi-extension-firefox-v${version}.zip</code> from Releases.</li><li>Open <code>about:debugging</code> → <b>This Firefox</b> → <b>Load Temporary Add-on</b>.</li><li>Select <code>manifest.json</code> inside the extracted folder for full <code>browser.cookies</code> access.</li>',
      in_tm_h: 'Tampermonkey & Violentmonkey',
      in_tm_ol: '<li>Open the <code>copi.user.js</code> link to install the build with <code>GM_cookie</code> and auto-update URLs.</li><li>Toggle via the Userscript menu, <code>Alt+Shift+C</code>, or a <b>3-finger tap</b> on touchscreens.</li>',
      footer_copy: '<b>Copi (Cookie Pookie)</b> v${version}, MIT License, josskixg',
      in_open_rel: 'Open GitHub Releases',
    };

    function safeGet(key) {
      try { return localStorage.getItem(key); } catch { return null; }
    }
    function safeSet(key, val) {
      try { localStorage.setItem(key, val); } catch {}
    }

    const langBtn = document.getElementById('langBtn');
    const idOriginals = {};
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.getAttribute('data-i18n');
      if (!(k in idOriginals)) idOriginals[k] = el.innerHTML;
    });
    let currentLang = safeGet('copi_pages_lang') === 'en' ? 'en' : 'id';
    function applyLang(lang) {
      currentLang = lang;
      document.documentElement.setAttribute('lang', lang);
      langBtn.textContent = lang.toUpperCase();
      document.querySelectorAll('[data-i18n]').forEach((el) => {
        const key = el.getAttribute('data-i18n');
        el.innerHTML = lang === 'en' && EN_DICT[key] ? EN_DICT[key] : idOriginals[key];
      });
      safeSet('copi_pages_lang', lang);
      if (typeof renderWb === 'function') renderWb();
    }
    langBtn.addEventListener('click', () => applyLang(currentLang === 'id' ? 'en' : 'id'));

    const html = document.documentElement;
    const themeBtn = document.getElementById('themeBtn');
    const metaTheme = document.getElementById('metaThemeColor');
    const SUN_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path></svg>';
    const MOON_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"></path></svg>';
    function applyPagesTheme(theme, persist) {
      const clean = theme === 'light' ? 'light' : 'dark';
      html.setAttribute('data-theme', clean);
      themeBtn.innerHTML = clean === 'dark' ? SUN_SVG : MOON_SVG;
      themeBtn.setAttribute('aria-pressed', clean === 'light' ? 'true' : 'false');
      if (metaTheme) metaTheme.setAttribute('content', clean === 'light' ? '#fff8f3' : '#141311');
      if (persist) {
        safeSet('copi_theme', clean);
        safeSet('copi_pages_theme', clean);
      }
    }
    const savedTheme = safeGet('copi_theme') || safeGet('copi_pages_theme');
    applyPagesTheme(savedTheme === 'light' || savedTheme === 'dark' ? savedTheme : 'dark', false);
    themeBtn.addEventListener('click', () => {
      const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      applyPagesTheme(next, true);
    });

    async function copyWithFeedback(text, btn, doneLabel = 'Tersalin!') {
      const orig = btn.textContent;
      let ok = false;
      try {
        await navigator.clipboard.writeText(text);
        ok = true;
      } catch {
        const ta = document.createElement('textarea');
        ta.value = text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand('copy');
        ta.remove();
      }
      btn.textContent = ok ? doneLabel : 'Gagal salin';
      setTimeout(() => { btn.textContent = orig; }, 1600);
    }

    document.querySelectorAll('[data-copy]').forEach((btn) => {
      btn.addEventListener('click', () => copyWithFeedback(btn.getAttribute('data-copy') || '', btn));
    });

    let masked = false;
    let activeWb = 'cookies';
    const mask = (v) => (!masked ? v : v.length <= 6 ? '•'.repeat(v.length) : v.slice(0, 4) + '…•••• (' + v.length + ')');

    const wbBody = document.getElementById('wbBody');
    const wbMaskBtn = document.getElementById('wbMaskBtn');

    function renderWb() {
      const jwtVal = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJwb29raWVfMDEiLCJyb2xlIjoiYWRtaW4ifQ.demo';
      const views = {
        cookies: \`
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">auth_jwt</div><div class="wb-val">\${mask(jwtVal)}</div><div class="wb-tags"><span class="tag amber">HttpOnly</span><span class="tag sky">Secure</span><span class="tag rose">JWT Valid</span><span class="tag green">Copy All</span></div></div><span class="wb-meta">.app.example.com</span></div>
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">csrf_token</div><div class="wb-val">\${mask('c7f91a2e8b4031d9')}</div><div class="wb-tags"><span class="tag sky">Frozen</span><span class="tag">SameSite:lax</span></div></div><span class="wb-meta">example.com</span></div>
          <p class="wb-note">\${currentLang === 'en' ? 'Quick toolbar: Copy All JSON, .json, Import, bulk flags (+Secure/SameSite), and [Auto-Backup].' : 'Toolbar cepat: Copy All JSON, .json, Import, bulk flags (+Secure/SameSite), dan [Auto-Backup].'}</p>\`,
        storage: \`
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">localStorage: user_profile</div><div class="wb-val">\${mask('{"id":42,"plan":"pro"}')}</div><div class="wb-tags"><span class="tag green">Copy All JSON</span><span class="tag amber">JS Snippet</span><span class="tag sky">Import</span></div></div></div>
          <pre class="wb-pre">IndexedDB: app_state (v3)
  sessions (1 row)  → export .json / Full DB
Cache API: static-v1 → Copy URLs / .json</pre>\`,
        watcher: \`
          <pre class="wb-pre">14:02:11 [cookie]  session_id  SET
  before: (absent)
  after : \${mask('sess_9f2a7c18')}
  caller: auth.bundle.js:142:18

14:02:14 [local]   debug_mode  BLOCKED (frozen)</pre>
          <p class="wb-note">\${currentLang === 'en' ? 'Internal Copi frames are filtered out so traces point directly to app code.' : 'Frame internal Copi otomatis disaring agar stack trace langsung menunjuk kode aplikasi.'}</p>\`,
        tokens: \`
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">JWT (cookie: auth_jwt)</div><div class="wb-val">\${mask(jwtVal)}</div><div class="wb-tags"><span class="tag green">Expires in 2h</span><span class="tag amber">Tamper / Edit</span><span class="tag">alg: none</span></div></div></div>
          <pre class="wb-pre">\${masked ? '••• Masked (click Copy for original) •••' : '{\\n  "sub": "pookie_01",\\n  "role": "admin",\\n  "scope": ["cookies", "vault"]\\n}'}</pre>\`,
        vault: \`
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">Admin Account (app.example.com)</div><div class="wb-tags"><span class="tag green">12 cookies</span><span class="tag">4 localStorage</span><span class="tag rose">AES-256-GCM</span></div></div><span class="tag amber">Apply</span></div>
          <pre class="wb-pre">Flow Diff (Baseline → Live):
  + [ADDED]   cookie: auth_jwt
  ~ [CHANGED] localStorage: cart_count ("0" → "2")</pre>\`,
        network: \`
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">POST /api/v1/checkout</div><div class="wb-tags"><span class="tag green">200</span><span class="tag">48ms</span><span class="tag sky">fetch</span></div></div><span class="tag amber">Replay</span></div>
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">GET /api/v1/profile</div><div class="wb-tags"><span class="tag amber">MOCK</span><span class="tag">2ms</span></div></div><span class="tag">.har 1.2</span></div>
          <p class="wb-note">\${currentLang === 'en' ? 'Paste any cURL command to load into Edit &amp; Replay. Mock/Block rules persist.' : 'Paste perintah cURL untuk di-load ke Edit &amp; Replay. Mock/Block rules otomatis tersimpan.'}</p>\`,
        console: \`
          <pre class="wb-pre">[14:04:01] ERROR [Uncaught Error] TypeError: undefined
[14:04:03] ERROR [Unhandled Rejection] HTTP 401
[14:04:05] LOG   &gt; document.cookie.length
           =&gt; 248</pre>
          <p class="wb-note">\${currentLang === 'en' ? 'Includes level filters (log/info/warn/error/result), search, Copy, and .log export.' : 'Dilengkapi filter level (log/info/warn/error/result), search, Copy, dan export .log.'}</p>\`,
        tools: \`
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">Diagnostic Report &amp; Settings Backup</div><div class="wb-tags"><span class="tag green">Report .md/.json</span><span class="tag amber">Export Settings</span><span class="tag sky">Import Settings</span></div></div></div>
          <p class="wb-note">\${currentLang === 'en' ? 'Element Picker (CSS/XPath/outerHTML), auto-run snippets per domain, Copy Unlocker, and SW reset.' : 'Element Picker (CSS/XPath/outerHTML), Quick Snippets auto-run per domain, Copy Unlocker, dan Service Worker reset.'}</p>\`,
      };
      wbBody.innerHTML = views[activeWb] || views.cookies;
    }

    document.querySelectorAll('.wb-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        activeWb = tab.getAttribute('data-wb') || 'cookies';
        document.querySelectorAll('.wb-tab').forEach((t) => {
          t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
        });
        renderWb();
      });
    });

    wbMaskBtn.addEventListener('click', () => {
      masked = !masked;
      wbMaskBtn.setAttribute('aria-pressed', masked ? 'true' : 'false');
      wbMaskBtn.textContent = masked ? 'Secrets Masked' : 'Mask Secrets';
      renderWb();
    });

    applyLang(currentLang);

    const hostInput = document.getElementById('hostUrl');
    const loaderOut = document.getElementById('loaderOut');
    const dragLoader = document.getElementById('dragLoader');
    const inlineOut = document.getElementById('inlineOut');
    const dragInline = document.getElementById('dragInline');

    function updateLoader() {
      const url = hostInput.value.trim();
      const snippet = "javascript:(()=>{if(window.__COPI__&&typeof window.__COPI__.toggle==='function'){window.__COPI__.toggle();return;}const s=document.createElement('script');s.src=" + JSON.stringify(url) + "+'?t='+Date.now();s.onerror=()=>alert('Copi gagal dimuat (kemungkinan terblokir CSP). Gunakan copi.via.user.js di Via Scripts atau Extension.');document.head.appendChild(s);})();";
      loaderOut.value = snippet;
      dragLoader.href = snippet;
    }

    hostInput.addEventListener('input', updateLoader);
    updateLoader();

    inlineOut.value = INLINE_URI;
    dragInline.href = INLINE_URI;

    document.getElementById('copyLoader').addEventListener('click', (e) => {
      copyWithFeedback(loaderOut.value, e.currentTarget, 'Loader tersalin!');
    });
    document.getElementById('copyInline').addEventListener('click', (e) => {
      copyWithFeedback(inlineOut.value, e.currentTarget, 'Inline tersalin!');
    });`;
}
