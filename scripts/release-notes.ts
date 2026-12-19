import { COPI_VERSION } from '../src/version';

export function buildBilingualReleaseNotes(tag = `v${COPI_VERSION}`): string {
  return `## Bahasa Indonesia (${tag})

### Fitur Baru & Pembaruan Besar v2.0
- **Cookie Engine v2 (CHIPS, Multi-Store & Root Domain)**: Extension MV3 kini memindai seluruh cookie store (Firefox Containers / Incognito) lewat \`getAllCookieStores()\` serta cookie terpartisi CHIPS (\`partitionKey: {}\`), dengan pengelompokan otomatis **root domain + subdomain** (misal membuka \`www.instagram.com\` langsung menampilkan \`.instagram.com\`, \`i.instagram.com\`, dan \`www.instagram.com\`).
- **Userscript \`GM_cookie\` Dual-API + Fallback Chain**: Mendukung API callback maupun Promise (\`GM.cookie.list\`), menggabungkan hasil \`{}\`, \`{ url }\`, dan \`{ partitionKey: {} }\` dengan \`cookieStore\`/\`document.cookie\` agar tidak ada cookie yang terlewat.
- **Badge \`CHIPS\` & \`Store\` + Bulk Export Pilihan**: Baris dan inspektor cookie menampilkan status \`partitionKey\`/\`storeId\`, serta bilah aksi masal kini mendukung salin \`JSON\`, \`Set-Cookie\`, \`copi1:\` Share, dan \`Header\` hanya untuk item terpilih.
- **Network Monitor v2 (Anti-Crash & \`sendBeacon\`)**: Hook \`fetch\`, \`XHR\`, \`WebSocket\`, dan \`navigator.sendBeacon\` diisolasi penuh agar kegagalan \`res.clone()\`, streaming SSE/video/biner besar, atau \`getAllResponseHeaders() === null\` tidak pernah memicu error pada halaman target.
- **Diagnosa Network Lebih Jelas & Filter Lengkap**: Penanda \`ABORT\`, \`OPAQUE\`, \`SENT\`/\`DROP\` (Beacon), \`>500ms\` (slow), filter baru (\`slow\`, \`beacon\`, \`opaque\`), tombol salin **Python \`requests\`** dan **Response Body**, plus **Regex toggle** untuk aturan Mock/Block.
- **Vault Auth Detection & Bulk Storage Share**: Kartu profil Vault menampilkan jumlah cookie \`HttpOnly\` / \`Auth\`, mempertahankan \`storeId\` & \`partitionKey\` saat Apply, dan tab Storage mendukung salin \`copi1:\` Share untuk key terpilih.
- **Penjelasan Transparan \`HttpOnly\` (Instagram \`sessionid\`)**: Cookie seperti \`sessionid\`, \`mid\`, atau \`datr\` di Instagram berflag \`HttpOnly\` sehingga browser memblokir JavaScript halaman (\`Via @grant none\` / Bookmarklet) membacanya; gunakan **Extension MV3** atau **Tampermonkey 5+ (\`GM_cookie\`)** untuk akses penuh.

### Perbaikan Bug
- Memperbaiki potensi \`fetch()\` gagal di situs target akibat \`res.clone()\` atau \`input.clone()\` yang berada di blok \`try/catch\` request utama.
- Memperbaiki error \`Cannot read properties of null (reading 'trim')\` saat \`xhr.getAllResponseHeaders()\` bernilai \`null\` pada request batal/CORS.
- Memperbaiki kesalahan \`replay()\` CORS dengan menghapus header terlarang browser (\`Host\`, \`Cookie\`, \`Origin\`, \`Sec-*\`) dan tidak memaksa \`credentials: 'include'\` pada endpoint lintas-origin.
- Memperbaiki crash \`'byteLength' in data\` saat \`WebSocket.send()\` dipanggil dengan payload primitif/null.
- Menghapus tag rilis lama \`v1.0.0\` sampai \`v1.2.0\` dan memulai ulang dari \`v2.0.0\`.

---

## English (${tag})

### Major v2.0 Features & Upgrades
- **Cookie Engine v2 (CHIPS, Multi-Store & Root Domain)**: Extension MV3 now queries all cookie stores via \`getAllCookieStores()\` (Incognito / Firefox Containers) plus Chromium CHIPS partitioned cookies (\`partitionKey: {}\`), and defaults to **root domain + all subdomains** (e.g. opening \`www.instagram.com\` captures \`.instagram.com\`, \`i.instagram.com\`, and \`www.instagram.com\`).
- **Dual-API \`GM_cookie\` + Merged Fallback Chain**: Supports both callback and Promise \`GM.cookie\` APIs, merging \`{}\`, \`{ url }\`, and \`{ partitionKey: {} }\` with \`cookieStore\`/\`document.cookie\` so no accessible cookie is silently dropped.
- **\`CHIPS\` & \`Store\` Badges + Selected Bulk Export**: Displays \`partitionKey\` and \`storeId\` on cookie rows and details, with selected-only export for \`JSON\`, \`Set-Cookie\`, \`copi1:\` Share, and \`Header\`.
- **Crash-Proof Network Monitor v2 + \`sendBeacon\`**: Fully isolates \`fetch\`, \`XHR\`, \`WebSocket\`, and \`navigator.sendBeacon\` interception so \`res.clone()\`, streaming SSE/binary responses, or \`getAllResponseHeaders() === null\` can never break host sites.
- **Rich Network Diagnostics & Filters**: Distinguishes \`ABORT\`, \`OPAQUE\`, \`BEACON\`, and \`>500ms\` slow requests with dedicated filter chips, one-click **Python \`requests\`** and **Response Body** copy buttons, and **Regex matching** on Mock/Block rules.
- **Vault Auth Metadata & Selected Storage Share**: Profile cards show \`HttpOnly\` / \`Auth\` counts, preserve \`storeId\` and \`partitionKey\` on Apply, and Storage bulk bar supports \`copi1:\` Share for checked keys.
- **Clear \`HttpOnly\` Boundary Notice**: Explains transparently why Instagram cookies such as \`sessionid\`, \`mid\`, and \`datr\` require **Extension MV3** or **Tampermonkey 5+ (\`GM_cookie\`)** rather than webpage JavaScript (\`Via @grant none\` / Bookmarklet).

### Bug Fixes
- Fixed \`fetch()\` observer errors (\`res.clone()\` / \`input.clone()\`) propagating into host site promises.
- Fixed \`TypeError\` when \`xhr.getAllResponseHeaders()\` returns \`null\` on aborted or CORS-blocked requests.
- Fixed CORS \`replay()\` failures by stripping forbidden browser headers and defaulting cross-origin replay to \`credentials: 'same-origin'\`.
- Fixed \`'byteLength' in data\` crash in patched \`WebSocket.send()\` for non-object payloads.
- Removed legacy \`v1.0.0\` through \`v1.2.0\` tags and bumped cleanly to \`v2.0.0\`.
`;
}
