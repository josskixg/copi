export const PAGES_MODULES_HTML = `    <section id="modules">
      <div class="container">
        <div class="sec-head">
          <h2 class="sec-title" data-i18n="mod_title">Bedah lengkap 8 bagian Extension</h2>
          <p class="sec-desc" data-i18n="mod_desc">Seluruh panel hidup di dalam Shadow DOM terisolasi sehingga CSS halaman target tidak pernah merusak tampilan Copi. Di HP, panel detail bisa di-minimize (Hide), dibuka setengah (Split), atau penuh (Full) agar daftar tetap lega.</p>
        </div>

        <div class="module-list">
          <article class="module-row">
            <div class="module-copy">
              <h3 class="module-name" data-i18n="m1_name">Cookies &amp; Security Audit</h3>
              <p class="module-summary" data-i18n="m1_sum">Manajer cookie lintas domain dengan Pin key favorit, tombol Copy per baris, Copy All JSON, Share string <code>copi1:</code>, Quick Import (termasuk <code>Set-Cookie:</code>), dan audit keamanan otomatis.</p>
              <ul class="feature-ul" data-i18n="m1_ul">
                <li><b>Pin favorit, Copy All, Share &amp; Quick Import</b> <span>langsung dari toolbar Cookies (JSON EditThisCookie, Netscape <code>cookies.txt</code>, <code>Cookie:</code>, multi-line <code>Set-Cookie:</code>, cURL, atau share string <code>copi1:</code>) tanpa perlu pindah ke Vault.</span></li>
                <li><b>Filter lengkap</b>: <span>All, <code>HttpOnly</code>, <code>Secure</code>, <code>JWT</code>, <code>&lt;24h</code> (segera kedaluwarsa), <code>Frozen</code>, dan <code>Audit</code>.</span></li>
                <li><b>Bulk actions cepat</b>: <span>perpanjang expiry <code>+30d</code>, set <code>+Secure</code>, ubah <code>SameSite</code> (<code>Lax</code>/<code>Strict</code>/<code>None+Secure</code>), copy header, atau hapus masal.</span></li>
                <li><b>Audit skor 0-100 &amp; <code>[Auto-Backup]</code></b>: <span>menandai kelemahan flag, batas header 4 KB, duplikat per domain, dan otomatis menyimpan 3 snapshot terakhir di Vault sebelum Clear.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>cookie-audit.report</span><span>score 68/100</span></div>
                <pre><span class="k">[CRITICAL]</span> auth_jwt: missing HttpOnly flag
<span class="k">[WARN]</span>     prefs: SameSite=None without Secure
<span class="b">[INFO]</span>     Header: 3,842 B / 4,096 B typical limit
<span class="s">[BACKUP]</span>   Saved "[Auto-Backup] Before Clear" to Vault</pre>
              </div>
            </div>
          </article>

          <article class="module-row flip">
            <div class="module-copy">
              <h3 class="module-name" data-i18n="m2_name">Storage, IndexedDB &amp; Cache API</h3>
              <p class="module-summary" data-i18n="m2_sum">Empat media penyimpanan browser lengkap dengan Pin key favorit, Rename &amp; Clone key, search lokal, multi-select bulk copy/hapus, tombol Copy per baris, Share string <code>copi1:</code>, dan import/export JSON penuh.</p>
              <ul class="feature-ul" data-i18n="m2_ul">
                <li><b>Pin, Rename, Clone, Copy All &amp; Share</b> <span>untuk <code>localStorage</code> dan <code>sessionStorage</code>: sematkan key penting di urutan teratas, ganti nama atau duplikat key dalam satu klik, salin semua sebagai JSON, JS snippet, atau string <code>copi1:</code>.</span></li>
                <li><b>Meteran kuota &amp; Freeze key</b>: <span>progress bar pemakaian terhadap limit ~5 MB dan kunci key agar tidak ditimpa script situs.</span></li>
                <li><b>IndexedDB browser &amp; Full DB Export</b>: <span>edit atau <code>Put</code> record JSON (mendukung <i>out-of-line keys</i>) lalu unduh satu store atau seluruh database ke <code>.json</code>.</span></li>
                <li><b>Cache API inspector</b>: <span>tombol <b>Copy URLs</b> (semua URL dalam satu bucket), download <code>.json</code>, serta hapus bucket usang.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>localStorage-restore.js</span><span>Copy All JS</span></div>
                <pre><span class="b">Object</span>.entries({
  <span class="s">"theme"</span>: <span class="s">"dark"</span>,
  <span class="s">"sidebar"</span>: <span class="s">"collapsed"</span>,
  <span class="s">"workspace_id"</span>: <span class="s">"ws_9f2a1"</span>
}).forEach(([k, v]) =&gt; <span class="k">localStorage</span>.setItem(k, <span class="b">String</span>(v)));</pre>
              </div>
            </div>
          </article>

          <article class="module-row">
            <div class="module-copy">
              <h3 class="module-name" data-i18n="m3_name">Live Watcher &amp; Freeze Lock</h3>
              <p class="module-summary" data-i18n="m3_sum">Ketahui script mana yang diam-diam mengubah atau menghapus cookie dan storage saat halaman berjalan.</p>
              <ul class="feature-ul" data-i18n="m3_ul">
                <li><b>Diff real-time <i>before → after</i></b>: <span>memantau mutasi <code>document.cookie</code>, <code>localStorage</code>, dan <code>sessionStorage</code> (serta event <code>HttpOnly</code> di mode Extension).</span></li>
                <li><b>JS Caller Stack Trace</b>: <span>menyaring frame internal Copi agar baris pemanggil pertama langsung menunjuk file aplikasi target.</span></li>
                <li><b>Freeze Lock per-domain</b>: <span>kunci nilai key atau kunci sebagai terhapus (<i>absent</i>) sehingga script halaman maupun header <code>Set-Cookie</code> di Extension diblokir dan dicatat sebagai <code>blocked</code>.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>watcher.stream</span><span>1 blocked</span></div>
                <pre><span class="k">14:02:11</span> [cookie] session_id  <span class="p">SET</span>
  before: <span class="c">"(absent)"</span>
  after : <span class="s">"sess_9f2a..."</span>
  caller: <span class="b">auth.bundle.js:142:18</span>

<span class="k">14:02:14</span> [local]  debug_mode  <span class="k">BLOCKED</span> (frozen = "true")</pre>
              </div>
            </div>
          </article>

          <article class="module-row flip">
            <div class="module-copy">
              <h3 class="module-name" data-i18n="m4_name">Auto-Decoder, JWT Workbench &amp; Token Scanner</h3>
              <p class="module-summary" data-i18n="m4_sum">Deteksi token otomatis di seluruh permukaan browser dan workbench untuk memeriksa atau memodifikasi JWT secara lokal.</p>
              <ul class="feature-ul" data-i18n="m4_ul">
                <li><b>Auto-Decoder ketat UTF-8</b>: <span>otomatis mengenali JWT, JSON, URL-encoded JSON, dan Base64 tanpa false-positive mojibake pada string acak.</span></li>
                <li><b>JWT Workbench</b>: <span>hitung mundur masa aktif <code>exp</code>, Copy Header/Payload terpisah, editor JSON, tombol <code>Set alg: none</code>, dan re-encode UTF-8 (ditandai <i>unsigned / unverified</i> untuk uji lokal).</span></li>
                <li><b>Token Scanner lintas sumber</b>: <span>mengumpulkan JWT, <code>Bearer</code>, <code>CSRF</code>, dan API key dari cookies, storage, serta header request network ke satu daftar.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>jwt-workbench</span><span>unsigned, local test</span></div>
                <pre>{ <span class="b">"alg"</span>: <span class="p">"none"</span>, <span class="b">"typ"</span>: <span class="s">"JWT"</span> }
{ <span class="b">"sub"</span>: <span class="s">"pookie_01"</span>, <span class="b">"role"</span>: <span class="s">"tester"</span>, <span class="b">"exp"</span>: <span class="k">1893456000</span> }

<span class="c">// Output re-encode (signature kosong untuk alg:none):</span>
<span class="s">eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0</span>.<span class="b">eyJzdWIiOiJwb29raWVfMDEi...</span>.</pre>
              </div>
            </div>
          </article>

          <article class="module-row">
            <div class="module-copy">
              <h3 class="module-name" data-i18n="m5_name">Session Vault, Flow Diff &amp; Enkripsi</h3>
              <p class="module-summary" data-i18n="m5_sum">Ganti akun dalam satu klik, bandingkan efek login/logout terhadap sesi, dan kirim bundle secara aman antar HP dan laptop.</p>
              <ul class="feature-ul" data-i18n="m5_ul">
                <li><b>Multi-account switcher</b>: <span>simpan snapshot lengkap (cookie + <code>localStorage</code> + <code>sessionStorage</code>) lalu terapkan kembali ke origin target kapan saja.</span></li>
                <li><b>Capture Flow Diff</b>: <span>klik <b>Capture Flow</b>, lakukan aksi di web (login, ganti tenant, checkout), lalu klik <b>Show Flow Diff</b> untuk melihat perubahan sebelum → sesudah secara presisi.</span></li>
                <li><b>11 format Export, <code>copi1:</code> Share &amp; AES-256-GCM</b>: <span>Bundle <code>.copi.json</code>, JSON EditThisCookie, Netscape <code>cookies.txt</code>, <code>Cookie:</code>, <code>Set-Cookie:</code> response headers, cURL, Python <code>requests</code>, Playwright, Puppeteer, Go, PowerShell, serta share string satu baris <code>copi1:</code> / <code>copi1e:</code> (gzip + WebCrypto <code>PBKDF2-SHA256</code>).</span></li>
                <li><b>Load File &amp; preview validasi</b>: <span>pilih file langsung dari HP/laptop; Copi menghitung jumlah cookie/storage atau mendeteksi enkripsi sebelum tombol Import ditekan.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>flow-diff (baseline → live)</span><span>3 changes</span></div>
                <pre><span class="s">[ADDED]</span>   cookie: auth_jwt
  + eyJhbGciOiJIUzI1NiJ9...
<span class="k">[CHANGED]</span> localStorage: cart_count
  - "0"
  + "2"
<span class="p">[REMOVED]</span> cookie: guest_banner</pre>
              </div>
            </div>
          </article>

          <article class="module-row flip">
            <div class="module-copy">
              <h3 class="module-name" data-i18n="m6_name">Network, WebSocket &amp; Mock/Block</h3>
              <p class="module-summary" data-i18n="m6_sum">Inspeksi lalu lintas <code>fetch</code>, <code>XMLHttpRequest</code>, dan <code>WebSocket</code> tanpa perlu DevTools desktop.</p>
              <ul class="feature-ul" data-i18n="m6_ul">
                <li><b>Paste cURL → Edit &amp; Replay</b>: <span>tempel perintah <code>curl</code> dari mana saja, parser otomatis mengisi method, URL, headers JSON, dan body untuk dikirim ulang di sesi browser aktif.</span></li>
                <li><b>Export <code>.har</code> 1.2</b>: <span>simpan seluruh log HTTP sebagai file HAR standar agar bisa dibuka di Chrome DevTools, Postman, atau Charles.</span></li>
                <li><b>Rule Block / Mock JSON persisten</b>: <span>cegat request <code>fetch</code> maupun <code>XHR</code>, kembalikan status dan body JSON palsu; seluruh aturan tersimpan di <code>CopiSettings</code> dan bertahan saat reload.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>copi-network.har</span><span>HAR 1.2</span></div>
                <pre><span class="k">POST</span> /api/v1/checkout  <span class="s">200</span>  48ms  <span class="b">fetch</span>
<span class="k">GET</span>  /api/v1/profile   <span class="k">200</span>   2ms  <span class="p">MOCK</span>
<span class="k">WS</span>   wss://app/live    <span class="s">RECV</span>  94 B</pre>
              </div>
            </div>
          </article>

          <article class="module-row">
            <div class="module-copy">
              <h3 class="module-name" data-i18n="m7_name">Console &amp; Uncaught Errors</h3>
              <p class="module-summary" data-i18n="m7_sum">REPL JavaScript lengkap dengan perekam error yang tetap menangkap crash saat kamu menguji situs di HP.</p>
              <ul class="feature-ul" data-i18n="m7_ul">
                <li><b>Tangkap <code>window.onerror</code> &amp; <code>unhandledrejection</code></b>: <span>selain membungkus <code>console.log/info/warn/error</code>, error runtime dan Promise gagal otomatis terekam dan dilepas rapi saat uninstall.</span></li>
                <li><b>Filter level &amp; search bar</b>: <span>saring cepat antara <code>all</code>, <code>log</code>, <code>info</code>, <code>warn</code>, <code>error</code>, dan <code>result</code>.</span></li>
                <li><b>Copy &amp; export <code>.log</code></b>: <span>salin hasil filter ke clipboard atau unduh file teks ber-timestamp.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>copi-console.log</span><span>filter: error</span></div>
                <pre>[14:04:01] <span class="p">[ERROR]</span> [Uncaught Error] TypeError: undefined
[14:04:03] <span class="p">[ERROR]</span> [Unhandled Rejection] HTTP 401 /api/me</pre>
              </div>
            </div>
          </article>

          <article class="module-row flip">
            <div class="module-copy">
              <h3 class="module-name" data-i18n="m8_name">Tools, Diagnostic Report &amp; Backup</h3>
              <p class="module-summary" data-i18n="m8_sum">Kumpulan utilitas harian, pembuat laporan bug sekali klik, dan backup konfigurasi menyeluruh.</p>
              <ul class="feature-ul" data-i18n="m8_ul">
                <li><b>Element Picker &amp; Copy Unlocker</b>: <span>sentuh elemen untuk mengambil CSS selector, XPath, <code>outerHTML</code>, sembunyikan, atau hapus; buka kunci blokir seleksi teks &amp; klik kanan.</span></li>
                <li><b>Quick Snippets &amp; Auto-Open Overlay per domain</b>: <span>simpan skrip JS sendiri, jadwalkan auto-run per domain, atau nyalakan <b>Auto-Open Overlay</b> agar panel Copi otomatis terbuka di domain kerja pilihan saat memakai Extension.</span></li>
                <li><b>Diagnostic Report (<code>.md</code> / <code>.json</code>)</b>: <span>gabungkan info environment, skor audit cookie, temuan token (otomatis tersamar saat <i>Mask Secrets</i> aktif), error console, dan request HTTP gagal ke satu file siap lampirkan ke issue/PR.</span></li>
                <li><b>Export / Import Settings</b>: <span>backup <code>protectedDomains</code>, <code>freezeRules</code>, <code>mockRules</code>, <code>snippets</code>, dan preferensi UI dalam satu file <code>.json</code>.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>copi-report-app.md</span><span>secrets masked</span></div>
                <pre><span class="b"># Copi Diagnostic Report (app.example.com)</span>
- Cookie Audit Score: <span class="k">82/100</span> (14 cookies, 6 HttpOnly)
- Secrets Masked    : <span class="s">Yes</span> (sk_l…••••)
- Console Errors    : <span class="p">2</span>
- Failed HTTP (&gt;=400): <span class="p">1</span></pre>
              </div>
            </div>
          </article>
        </div>

        <div class="global-strip">
          <div class="global-item">
            <h3 data-i18n="g1_t">Collapsible Detail &amp; Safe-Area</h3>
            <p data-i18n="g1_p">Di layar HP, daftar key mengambil ruang penuh secara default. Tap baris untuk membuka detail, klik <b>Hide</b> untuk minimize ke strip tipis, atau <b>Full</b> untuk fokus membaca. Padding bawah mengikuti <code>env(safe-area-inset-bottom)</code>.</p>
          </div>
          <div class="global-item">
            <h3 data-i18n="g2_t">Mask Secrets &amp; Auto-Refresh</h3>
            <p data-i18n="g2_p">Satu tombol di header menyamarkan nilai cookie, storage, token, dan Auto-Decoder saat screenshot (tombol Copy tetap menyalin nilai asli). Toggle <code>Auto</code>/<code>LIVE</code> me-refresh tiap 2 detik hanya ketika tab aktif.</p>
          </div>
          <div class="global-item">
            <h3 data-i18n="g3_t"><code>window.__COPI__</code> &amp; Command Palette</h3>
            <p data-i18n="g3_p">Tekan <code>Ctrl+K</code> untuk Copy All Cookies JSON, Storage, atau Full Origin Bundle, dan sembunyikan FAB sementara (tap 3 jari di HP). Di DevTools, tersedia helper <code>copyCookies()</code>, <code>copyLocal()</code>, dan <code>copySession()</code>.</p>
          </div>
        </div>
      </div>
    </section>`;
