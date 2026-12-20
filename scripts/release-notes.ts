import { COPI_VERSION } from '../src/version';

export function buildBilingualReleaseNotes(tag = `v${COPI_VERSION}`): string {
  return `## Bahasa Indonesia (${tag})

### Perbaikan Bug Utama
- **Blokir Pop-up di Dalam \`<iframe>\`**: Menambahkan metadata \`@noframes\` pada header userscript (Tampermonkey & Via Browser), \`all_frames: false\` eksplisit pada manifest ekstensi MV3, serta guard runtime \`isTopWindow()\` (\`window.top === window.self\` dengan \`try/catch\`) di seluruh entrypoint dan \`mountCopi()\`, sehingga Copi tidak lagi muncul di dalam iframe iklan, embed, atau captcha.
- **Tutup Per-Tab Bertahan Saat Pindah Website**: Menutup Copi (\`×\` / **Hide Floating Icon**) kini menyimpan status tertutup untuk tab tersebut: **Extension MV3** memakai \`tabId\` di \`chrome.storage.session\` (otomatis dibersihkan saat tab ditutup), **Tampermonkey/Violentmonkey** memakai \`GM_getTab\` / \`GM_saveTab\`, dan **Via Browser / Standalone** memakai marker non-destruktif pada \`window.name\` + \`sessionStorage\`. Status langsung terhapus saat dibuka kembali lewat **Undo**, ketuk 3 jari (userscript), \`Alt+Shift+C\`, atau menu ekstensi/userscript.
- **Detail Network Capture Lengkap Ala DevTools**:
  - Menambahkan card **General** (Request URL + tombol Copy, Method, Status, Type, Duration, Credentials, Timestamp), **Request Headers**, **Payload** (otomatis mengurai query string parameters & prettify Request Body JSON), **Response Headers** (sebelumnya belum ditampilkan di subtab **HTTP**), dan **Response Body**.
  - Request \`fetch()\` kini langsung dicatat dengan \`upsert\` sebelum body selesai dibaca, \`XMLHttpRequest\` dengan \`responseType = 'json'\` / \`'document'\` menampilkan isi body sebenarnya (bukan teks \`[json response]\`), dan header duplikat \`setRequestHeader\` digabung sesuai spesifikasi XHR.

### Fitur Sebelumnya yang Tetap Hadir
- Live raw headers \`chrome.webRequest\` (\`Raw (MV3)\`), tombol cek update in-extension, multi-format **Copy All** (11 mode Cookies & 6 mode Storage), tombol **Auth (N)**, **Extend All +30d**, **Compare 2 Profiles**, **per-site icon blocklist**, serta komponen dropdown Material 3 custom di seluruh 8 tab.

---

## English (${tag})

### Key Bug Fixes
- **Block Overlay Inside \`<iframe>\`**: Added \`@noframes\` to userscript headers (Tampermonkey & Via Browser), explicit \`all_frames: false\` to MV3 extension manifests, and a runtime \`isTopWindow()\` guard (\`window.top === window.self\` with \`try/catch\`) across all entrypoints and \`mountCopi()\` so Copi never spawns inside ad, embed, or captcha iframes.
- **Per-Tab Close State Persists Across Navigation**: Closing Copi (\`×\` / **Hide Floating Icon**) now stays closed for that tab across page navigations: **Extension MV3** tracks \`tabId\` in \`chrome.storage.session\` (cleaned up on \`tabs.onRemoved\`), **Tampermonkey/Violentmonkey** uses \`GM_getTab\` / \`GM_saveTab\`, and **Via Browser / Standalone** uses a non-destructive \`window.name\` marker plus \`sessionStorage\`. Reopening via **Undo**, 3-finger tap (userscript), \`Alt+Shift+C\`, or the menu clears it immediately.
- **Complete DevTools-Style Network Capture Details**:
  - Added dedicated **General** (Request URL + Copy, Method, Status, Type, Duration, Credentials, Timestamp), **Request Headers**, **Payload** (parsed query string params + prettified JSON Request Body), **Response Headers** (previously omitted in the **HTTP** subtab), and **Response Body** cards.
  - \`fetch()\` now calls \`upsert\` immediately so URL/headers/payload appear before body streaming finishes, \`XMLHttpRequest\` with \`responseType = 'json'\` / \`'document'\` now captures the actual payload instead of \`[json response]\`, and repeated \`setRequestHeader\` calls are merged per spec.

### Also Included
- Live \`chrome.webRequest\` raw headers (\`Raw (MV3)\`), in-extension update checker button, multi-format **Copy All** (11 Cookie modes & 6 Storage modes), **Auth (N)** copy, **Extend All +30d**, **Compare 2 Profiles**, **per-site icon blocklist**, and custom Material 3 menus across all 8 tabs.
`;
}
