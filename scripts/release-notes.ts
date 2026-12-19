import { COPI_VERSION } from '../src/version';

export function buildBilingualReleaseNotes(tag = `v${COPI_VERSION}`): string {
  return `## Bahasa Indonesia (${tag})

### Fitur Baru & Pembaruan Utama
- **Live Raw Headers \`chrome.webRequest\` (Extension MV3)**: Subtab baru **Raw (MV3)** di tab Network menangkap trafik HTTP asli per tab langsung dari *network stack* browser (` + "`extraHeaders`" + ` di Chromium, fallback otomatis di Firefox), menampilkan header mentah **\`Cookie:\`** dan **\`Set-Cookie:\`** (termasuk **\`HttpOnly\`** seperti \`sessionid\` Instagram) layaknya tab Network F12!
- **Copy & Import Langsung \`Set-Cookie:\`**: Pada subtab **Raw (MV3)** tersedia filter cepat (\`All\`, \`Set-Cookie\`, \`Cookie\`, \`XHR/Fetch\`, \`Doc\`, \`4xx/Err\`), opsi *All tabs*, tombol **Copy \`Set-Cookie\`**, **Import to Cookies**, **Copy \`Cookie:\`**, dan **Copy \`cURL\`** lengkap dengan header \`Cookie:\` asli.
- **Tombol Cek & Notifikasi Update Otomatis**: Extension MV3 mengecek rilis terbaru di GitHub secara ringan (di-cache 6 jam di background service worker). Jika versi baru tersedia, tombol **` + "`vX.Y.Z`" + `** otomatis muncul di header panel untuk langsung membuka halaman unduhan rilis terbaru, plus tombol manual **Check for Updates** di tab **Tools → Info & Reset**.
- **Banner Notice Bisa Di-Hide & Toolbar Cookies \`Compact\`**: Seluruh banner informasi (termasuk notice \`Web / Bookmarklet\` / \`HttpOnly\` dan MV3 \`webRequest\`) kini memiliki tombol tutup (\`×\`) yang tersimpan di \`localStorage\` (dapat dikembalikan lewat **Restore Hidden Notices** di Tools), dan toolbar Cookies memiliki tombol **Compact / Tools** untuk menyembunyikan baris chip & tombol aksi saat ingin ruang daftar maksimal.
- **Multi-Format \`Copy All\` & Download (11 Mode Cookies)**: Tombol **Copy All** dan download sekarang memiliki pemilih format yang tersimpan di \`localStorage\`: **Cookies** mendukung \`JSON\`, \`Plain\`, \`Header\`, \`Set-Cookie\`, \`Netscape\`, \`cURL\`, \`Python\`, \`Playwright\`, \`Puppeteer\`, \`Go\`, dan \`PowerShell\` (plus tombol **Auth (N)** untuk menyalin cookie yang dipin/berpola auth saja dan bulk \`Plain\`); **Storage** (\`localStorage\` / \`sessionStorage\`) mendukung \`JSON\`, \`Plain\`, \`JS\`, \`ENV\`, \`CSV\`, dan \`TSV\` (plus bulk \`Plain\`).
- **Tutup Total Floating Icon & Blocklist Domain**: Ikon mengambang Copi kini memiliki tombol tutup (\`×\`) langsung di sudut kiri-atas plus tombol **Hide Floating Icon** dan **Hide Icon on <domain>** (blocklist permanen per situs) di tab **Tools → Info & Reset** lengkap dengan tombol **Undo** 6 detik. Tetap bisa dibuka lagi lewat reload (untuk tutup sementara), ketuk 3 jari (userscript), atau \`Alt+Shift+C\`.
- **Peningkatan \`Raw (MV3)\`, \`<24h\` & Vault Diff**: Subtab **Raw (MV3)** menambah kolom pencarian URL/isi header, tombol **Copy \`fetch\`**, **Copy \`Python\`**, dan export **\`.json\`**. Filter Cookies **\`<24h\`** menambah tombol **Extend All +30d**, dan **Session Vault** menambah tombol **Compare 2 Profiles**, **Swap**, serta **Copy JSON** pada laporan diff.

### Catatan & Batas MV3
- Di Manifest V3, \`chrome.webRequest\` bersifat *read-only observer* dan tidak menyediakan *response body*; gunakan subtab **HTTP** untuk melihat body JSON / Replay / Mock.
- Userscript Via (\`@grant none\`) dan Bookmarklet tetap tunduk pada sandbox JS browser sehingga tidak bisa membaca header \`Cookie:\` / \`Set-Cookie:\` (\`HttpOnly\`).

---

## English (${tag})

### New Features & Highlights
- **Live Raw Headers via \`chrome.webRequest\` (Extension MV3)**: New **Raw (MV3)** subtab in Network captures real HTTP traffic per tab directly from the browser network stack (using \`extraHeaders\` on Chromium with automatic Firefox fallback), exposing raw **\`Cookie:\`** and **\`Set-Cookie:\`** headers (including **\`HttpOnly\`** cookies like Instagram \`sessionid\`).
- **One-Click \`Set-Cookie:\` Copy & Import**: Filter by \`All\`, \`Set-Cookie\`, \`Cookie\`, \`XHR/Fetch\`, \`Doc\`, or \`4xx/Err\`, toggle *All tabs*, copy raw \`Set-Cookie:\` or \`Cookie:\` headers, **Import to Cookies** directly, or copy **\`cURL\`** including the real \`Cookie:\` header.
- **In-Extension Update Button & Checker**: Extension MV3 checks GitHub Releases lazily (cached 6 hours in the service worker). When a newer version exists, a compact **\`vX.Y.Z\`** update button appears in the header linking straight to the latest release, alongside a manual **Check for Updates** card in **Tools → Info & Reset**.
- **Dismissible Notices & Collapsible \`Compact\` Toolbar**: Info banners (including \`Web / Bookmarklet\` / \`HttpOnly\` and MV3 \`webRequest\` notices) can now be dismissed persistently with \`×\` (restorable via **Restore Hidden Notices** in Tools), and the Cookies toolbar adds a **Compact / Tools** toggle to collapse filters & action rows for maximum list room.
- **Multi-Format \`Copy All\` & Download (11 Cookie Modes)**: Persisted format selectors sit right next to **Copy All** and drive the matching download extension: **Cookies** supports \`JSON\`, \`Plain\`, \`Header\`, \`Set-Cookie\`, \`Netscape\`, \`cURL\`, \`Python\`, \`Playwright\`, \`Puppeteer\`, \`Go\`, and \`PowerShell\` (plus an **Auth (N)** button for pinned/auth cookies and bulk \`Plain\`); **Storage** (\`localStorage\` / \`sessionStorage\`) supports \`JSON\`, \`Plain\`, \`JS\`, \`ENV\`, \`CSV\`, and \`TSV\` (plus bulk \`Plain\`).
- **Fully Close Floating Icon & Per-Site Blocklist**: The overlay floating icon now has a direct \`×\` close button at its top-left corner plus **Hide Floating Icon** and **Hide Icon on <domain>** (persistent per-site blocklist) in **Tools → Info & Reset**, with a 6-second **Undo** action. Reopen anytime via reload (temporary close), 3-finger tap (userscript), or \`Alt+Shift+C\`.
- **Upgraded \`Raw (MV3)\`, \`<24h\` & Vault Diff**: The **Raw (MV3)** subtab adds free-text URL/header search, **Copy \`fetch\`**, **Copy \`Python\`**, and **\`.json\`** export. The Cookies **\`<24h\`** filter adds **Extend All +30d**, and **Session Vault** adds **Compare 2 Profiles**, **Swap**, and **Copy JSON** on diff reports.

### MV3 Notes
- \`chrome.webRequest\` in MV3 is a read-only observer without response bodies; use the **HTTP** subtab for response bodies, Replay, and Mock/Block rules.
- Via Userscript (\`@grant none\`) and Bookmarklet remain sandboxed to page JavaScript and cannot read \`Cookie:\` / \`Set-Cookie:\` (\`HttpOnly\`).
`;
}
