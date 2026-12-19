<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo/copi-lockup-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="brand/logo/copi-lockup-light.svg" />
    <img alt="Copi (Cookie Pookie)" src="brand/logo/copi-lockup-light.svg" width="320" />
  </picture>
</p>

<p align="center">
  <strong>Universal Cookie, Storage, Session Vault &amp; Lightweight DevTools</strong><br />
  One codebase: builds to Standalone JS, Via Browser / Tampermonkey Userscript, Bookmarklet, Chromium MV3, and Firefox MV3.
</p>

---

## Features

- **Layered Capability Adapter**: Automatically adapts to its runtime:
  - **Browser Extension (Chromium MV3 & Firefox MV3)**: *God Mode* via `chrome.cookies` / `browser.cookies` to inspect, edit, delete, and freeze cookies across **all domains** including `HttpOnly`, `Secure`, and `SameSite`, plus inspect `localStorage`, `sessionStorage`, `IndexedDB`, and `Cache API` across open tabs via **In-Page Overlay**, **Popup**, or **Full Dashboard Tab**.
  - **Userscript (`copi.user.js` / `copi.via.user.js`)**: CSP-safe for Tampermonkey/Violentmonkey (`GM_cookie` + `GM_getValue`/`GM_setValue`) and **Via Browser (Android)** (`@grant none`, `@run-at document-end`, plus `<1 KB` loader variant `copi.via-loader.user.js`).
  - **Standalone `.js` & Bookmarklet**: Zero-install single-file IIFE (`~32 KB` gzip) for current-origin cookies, storage, and live debugging.
- **Cookie Engine v2 (`v2.0.0` / `v2.2.2`)**: Extension MV3 queries all cookie stores via `getAllCookieStores()` (Incognito / Firefox Containers) plus Chromium **CHIPS partitioned cookies** (`partitionKey: {}`), and defaults to **root domain + all subdomains** (e.g. `www.instagram.com` shows `.instagram.com`, `i.instagram.com`, and `www.instagram.com`). Userscript `GM_cookie` supports both callback and Promise APIs with merged fallback to `cookieStore`/`document.cookie`. Includes `CHIPS` & `Store` badges, **Pin favorite keys**, **multi-format Copy All & Download (11 modes)** (`JSON`, `Plain`, `Header`, `Set-Cookie`, `Netscape`, `cURL`, `Python`, `Playwright`, `Puppeteer`, `Go`, `PowerShell`), **Auth (N)** pinned/auth-only copy, selected-only bulk export (`Plain`, `JSON`, `Set-Cookie`, `copi1:`, `Header`), **Quick Import**, **collapsible `Compact` / `Tools` toolbar**, sort A-Z/Size/Expiry, expiry presets, `Clear Expired`, `Expiring <24h` filter with **Extend All +30d**, bulk `+Secure` / `SameSite` flags, and `[Auto-Backup]` Vault snapshot. *(Note: `HttpOnly` cookies such as Instagram `sessionid`, `mid`, and `datr` are blocked from webpage JS by browsers, so Via `@grant none` / Bookmarklet can only read non-`HttpOnly` cookies; use Extension MV3 or Tampermonkey 5+ `GM_cookie` for full access.)*
- **Storage, IndexedDB & Cache API**: Full CRUD for `localStorage` & `sessionStorage` (**Pin favorite keys**, **Rename & Clone keys**, **local search**, sort, multi-select bulk `Plain`/`JSON`/`copi1:` Share/delete, **per-row Copy & `JS` snippet**, **multi-format Copy All & Download** (`JSON`, `Plain`, `JS`, `ENV`, `CSV`, `TSV`), **Quick Import**, JSON Prettify/Minify), **IndexedDB** (databases → object stores → JSON records + import/export store/full-DB JSON), and **Cache API** (**Copy All URLs** & bucket `.json` export).
- **Live Watcher + JS Caller Stack Trace + Freeze Lock**: Hooks `document.cookie` and `Storage.prototype` to show real-time before→after diffs with the exact calling JS stack trace; freeze/lock keys so page scripts (and `Set-Cookie` headers in Extension mode) cannot overwrite or delete them.
- **Auto-Decoder, JWT Workbench & Token Scanner**: Inline decoding for **JWT** (header, payload, live expiry countdown, Copy Header/Payload, and **Tamper / Re-encode Workbench** with `alg: none` marked unsigned/unverified for local testing), **JSON**, **URL-encoded**, and **Base64** values, plus an automatic scanner across cookies, storage, and network headers.
- **Mask Secrets, Auto-Refresh & Persistent UI (`v2.0.0`)**: One-click *Safe Share Mode* to redact cookies/storage/tokens/Auto-Decoder during screenshots (copy still copies raw value), visibility-aware 2s auto-refresh, persistent dock/tab/sheet-height/detail-split/FAB position with viewport rotation clamping, **Auto-Open Overlay per domain** in Extension mode, mobile `safe-area-inset-bottom` padding, temporary *Hide Floating Button* via Command Palette (restore with 3-finger tap or `Alt+Shift+C`), **1-click Diagnostic Report** (`.md`/`.json`), and **Settings Backup/Restore** (`.json`).
- **Session Vault & Universal Export/Import (11 Formats + `copi1:` Share String)**: 1-click multi-account profile switcher with `HttpOnly`/`Auth`/`CHIPS` badges, **Capture Flow Diff** (Baseline → Action → Diff), and **Compare 2 Profiles** (with `Swap` and `Copy JSON`); export/import with file picker (**Load File**) and live format detection preview for **EditThisCookie JSON**, **Netscape `cookies.txt`**, **`Cookie:` header**, **multi-line `Set-Cookie:` response headers**, **`cURL`**, **Python `requests`**, **Playwright/Puppeteer/Go/PowerShell**, **Copi Session Bundle (`.copi.json`)**, and single-line **`copi1:` / `copi1e:` compact share strings** (native gzip + optional **AES-256-GCM WebCrypto** passphrase encryption).
- **Crash-Proof Network Monitor v2, MV3 Raw Headers (`v2.2.2`) & Console Tabs**: In **Extension MV3**, the **Raw (MV3)** subtab uses `chrome.webRequest` (`extraHeaders` on Chromium, automatic Firefox fallback) to capture raw **`Cookie:`** and **`Set-Cookie:`** headers (including `HttpOnly`) per tab with **free-text URL/header search**, one-click **Copy / Import to Cookies**, **`.json` export**, and **cURL / `fetch()` / Python `requests`** with real `Cookie:` header; the **HTTP** subtab safely intercepts `fetch`, `XMLHttpRequest`, `WebSocket`, and `navigator.sendBeacon` (isolated from host requests, skipping streaming SSE/binary bodies), distinguishes `ABORT`, `OPAQUE`, `BEACON`, and `>500ms` slow requests with filter chips, **Paste cURL → Edit & Replay**, **Copy Response Body / Python `requests`**, **Regex Mock/Block rules**, and **Export `.har` (1.2)**.
- **In-Extension Update Button & Flexible Floating Icon (`v2.2.2`)**: Checks GitHub Releases lazily (6h cache in MV3 service worker) and shows a header update button linking to the latest release, plus a manual **Check for Updates** card in **Tools → Info & Reset**. Overlay floating icon includes a direct `×` close button with 6s `Undo`, **Hide Floating Icon**, and a persistent **per-site icon blocklist** (`Hide Icon on <domain>`).
- **Obsidian Pookie Shadow DOM UI (`v1.2.0`)**: Fully isolated CSS inside Shadow DOM (Dark & Light themes), draggable edge-snapping FAB, **collapsible mobile detail pane** (`Hide` / `Split` / `Full` so the list stays roomy on phones), resizable bottom-sheet (drag 28–96 vh, tap handle or header button for 48↔95 vh, drag below 20 vh to minimize), clean mobile header, `window.__COPI__` copy helpers, and auto-updating Via Browser loader (`?v=1.2.0&t=...`).

## Install from Releases (No Build Needed)

Download ready-to-use files from [GitHub Releases](https://github.com/josskixg/copi/releases/latest) or the [GitHub Pages Bookmarklet Generator](https://josskixg.github.io/copi/) *(enable Settings → Pages → Source: GitHub Actions once)*:

- **Userscript (Via Browser Android)**: Import [`copi.via.user.js`](https://josskixg.github.io/copi/copi.via.user.js) (self-contained, `@grant none`, `@run-at document-end`) or [`copi.via-loader.user.js`](https://josskixg.github.io/copi/copi.via-loader.user.js) (`<1 KB` remote loader for Via's paste buffer).
- **Userscript (Tampermonkey / Violentmonkey)**: Open [`copi.user.js`](https://github.com/josskixg/copi/releases/latest/download/copi.user.js) (includes `GM_*` grants and `@downloadURL` / `@updateURL` for auto-updates).
- **Chrome / Edge / Brave / Kiwi / Mises**: Download `copi-extension-chrome-v*.zip`, extract, then load via `chrome://extensions` → Developer Mode → *Load unpacked*.
- **Firefox Desktop / Android**: Download `copi-extension-firefox-v*.zip`, load temporarily via `about:debugging` → *Load Temporary Add-on* → `manifest.json`.
- **Bookmarklet**: Open the [Bookmarklet Generator](https://josskixg.github.io/copi/) and copy the **Loader Bookmarklet** pointing to `https://josskixg.github.io/copi/copi.min.js`.

## Quick Start (Build from Source)

Requires [Bun](https://bun.sh/) (`>= 1.2`).

```bash
bun install
bun run build
```

This generates all 5 distribution targets under `dist/`:

| Target | Path | Usage |
|---|---|---|
| Standalone JS | `dist/standalone/copi.min.js` | Host on CDN/GitHub Pages or inject via DevTools |
| Userscript (Tampermonkey/Violentmonkey) | `dist/userscript/copi.user.js` | `GM_cookie` + `GM_*` grants, auto-update URLs |
| Userscript (Via Browser) | `dist/userscript/copi.via.user.js` | Self-contained `@grant none`, `@run-at document-end` |
| Userscript Loader (Via Browser) | `dist/userscript/copi.via-loader.user.js` | `<1 KB` loader fetching `copi.min.js` from GitHub Pages |
| Bookmarklet | `dist/bookmarklet/bookmarklet.html` | Interactive Loader & Inline bookmarklet generator |
| Chrome / Edge / Brave / Kiwi / Mises | `dist/extension-chrome/` | `chrome://extensions` → Developer Mode → *Load unpacked* |
| Firefox Desktop / Android | `dist/extension-firefox/` | `about:debugging` → *Load Temporary Add-on* → `manifest.json` |

### Local Playground & Tests

```bash
# Start local offline playground + mock /api/ping server (default port 4173, auto-fallback if busy)
bun run dev

# Custom port or expose on LAN for testing in Via Browser (Android)
bun run dev -- --port 8080
bun run dev -- --port 8080 --host 0.0.0.0

# Typecheck & unit tests (JWT/token scanner, multi-format parsers, AES-256-GCM)
bun run typecheck
bun test
```

### Publishing a Release

Version numbers in the built userscript header and extension manifests are automatically synced from `package.json`.

```bash
# 1. Bump "version" in package.json (e.g. 1.0.1)
# 2. Commit, tag, and push to trigger .github/workflows/release.yml
git tag v1.0.1
git push origin main v1.0.1
```

Local dry-run packaging is also available via `bun run package` (outputs to `release/`).

## Via Browser (Android) Guide

1. **Userscript (Recommended, CSP-safe)**: Import `copi.via.user.js` (self-contained, `@grant none`, `@run-at document-end`, matches `https://*/*` and `http://*/*`) into **Via → Settings → Scripts → Add (+)**. If Via truncates large pasted scripts or URL import fails, paste the tiny `<1 KB` `copi.via-loader.user.js` instead. A collapsed floating button appears on pages (or tap with **3 fingers** to toggle).
2. **Mobile Sheet Resize**: Drag the top handle bar up/down (28–96 vh), tap the handle bar or header expand/shrink button to toggle 48↔95 vh, or drag below 20 vh to minimize back to the floating button.
3. **Bookmarklet**: Open `dist/bookmarklet/bookmarklet.html`, set the URL where you host `copi.min.js`, copy the **Loader Bookmarklet**, save it as a bookmark, and launch it from the address bar on any site.

## Brand Assets

Final vector masters, monochrome variants, `favicon.ico`, PWA web icons, and colour/usage guidelines live in [`brand/logo/`](brand/logo/BRAND-GUIDE.md).

## License

[MIT](LICENSE)
