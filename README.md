<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="brand/logo/copi-lockup-dark.svg" />
    <source media="(prefers-color-scheme: light)" srcset="brand/logo/copi-lockup-light.svg" />
    <img alt="Copi — Cookie Pookie" src="brand/logo/copi-lockup-light.svg" width="320" />
  </picture>
</p>

<p align="center">
  <strong>Universal Cookie, Storage, Session Vault &amp; Lightweight DevTools</strong><br />
  One codebase — builds to Standalone JS, Via Browser / Tampermonkey Userscript, Bookmarklet, Chromium MV3, and Firefox MV3.
</p>

---

## Features

- **Layered Capability Adapter**: Automatically adapts to its runtime:
  - **Browser Extension (Chromium MV3 & Firefox MV3)**: *God Mode* via `chrome.cookies` / `browser.cookies` — inspect, edit, delete, and freeze cookies across **all domains** including `HttpOnly`, `Secure`, and `SameSite`, plus inspect `localStorage`, `sessionStorage`, `IndexedDB`, and `Cache API` across open tabs via **In-Page Overlay**, **Popup**, or **Full Dashboard Tab**.
  - **Userscript (`copi.user.js`)**: CSP-safe for **Via Browser (Android)**, Tampermonkey, and Violentmonkey — uses `GM_cookie` and `GM_getValue`/`GM_setValue` when available.
  - **Standalone `.js` & Bookmarklet**: Zero-install single-file IIFE (`~32 KB` gzip) for current-origin cookies, storage, and live debugging.
- **Cookies & Storage Suite**: Full CRUD for Cookies, `localStorage`, `sessionStorage`, **IndexedDB** (databases → object stores → JSON records), and **Cache API**.
- **Live Watcher + JS Caller Stack Trace + Freeze Lock**: Hooks `document.cookie` and `Storage.prototype` to show real-time before→after diffs with the exact calling JS stack trace; freeze/lock keys so page scripts (and `Set-Cookie` headers in Extension mode) cannot overwrite or delete them.
- **Auto-Decoder & Token Scanner**: Inline decoding for **JWT** (header, payload, live expiry countdown), **JSON**, **URL-encoded**, and **Base64** values, plus an automatic scanner across cookies, storage, and network headers.
- **Session Vault & Universal Export/Import**: 1-click multi-account profile switcher; export/import **EditThisCookie JSON**, **Netscape `cookies.txt`**, **`Cookie:` header**, **`cURL`**, **Python `requests`**, and **Copi Session Bundle (`.copi.json`)** with optional **AES-256-GCM (WebCrypto)** passphrase encryption for safe mobile ↔ desktop transfer.
- **Lightweight Network & Console Tabs**: Captures `fetch` & `XMLHttpRequest` with headers, body, **Copy as cURL / fetch**, and 1-click **Replay**, plus an interactive JS console (`Alt+Shift+C` toggle, `Ctrl+K` quick search).
- **Obsidian Pookie Shadow DOM UI**: Fully isolated CSS inside Shadow DOM (Dark & Light themes), draggable edge-snapping FAB, adaptive mobile bottom-sheet for Via Browser, and resizable floating/docked panel on desktop.

## Quick Start

Requires [Bun](https://bun.sh/) (`>= 1.2`).

```bash
bun install
bun run build
```

This generates all 5 distribution targets under `dist/`:

| Target | Path | Usage |
|---|---|---|
| Standalone JS | `dist/standalone/copi.min.js` | Host on CDN/GitHub Pages or inject via DevTools |
| Userscript | `dist/userscript/copi.user.js` | Via Browser (*Settings → Scripts*), Tampermonkey, Violentmonkey |
| Bookmarklet | `dist/bookmarklet/bookmarklet.html` | Interactive Loader & Inline bookmarklet generator |
| Chrome / Edge / Brave / Kiwi / Mises | `dist/extension-chrome/` | `chrome://extensions` → Developer Mode → *Load unpacked* |
| Firefox Desktop / Android | `dist/extension-firefox/` | `about:debugging` → *Load Temporary Add-on* → `manifest.json` |

### Local Playground & Tests

```bash
# Start local offline playground + mock /api/ping server at http://localhost:4173/
bun run dev

# Typecheck & unit tests (JWT/token scanner, multi-format parsers, AES-256-GCM)
bun run typecheck
bun test
```

## Via Browser (Android) Guide

1. **Userscript (Recommended, CSP-safe)**: Copy `dist/userscript/copi.user.js` into **Via → Settings → Scripts → Add (+)**. A lightweight collapsed floating button appears on pages (or tap with **3 fingers** to toggle).
2. **Bookmarklet**: Open `dist/bookmarklet/bookmarklet.html`, set the URL where you host `copi.min.js`, copy the **Loader Bookmarklet**, save it as a bookmark, and launch it from the address bar on any site.

## Brand Assets

Final vector masters, monochrome variants, `favicon.ico`, PWA web icons, and colour/usage guidelines live in [`brand/logo/`](brand/logo/BRAND-GUIDE.md).

## License

[MIT](LICENSE)
