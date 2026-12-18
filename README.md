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
  - **Userscript (`copi.user.js` / `copi.via.user.js`)**: CSP-safe for Tampermonkey/Violentmonkey (`GM_cookie` + `GM_getValue`/`GM_setValue`) and **Via Browser (Android)** (`@grant none`, `@run-at document-end`, plus `<1 KB` loader variant `copi.via-loader.user.js`).
  - **Standalone `.js` & Bookmarklet**: Zero-install single-file IIFE (`~32 KB` gzip) for current-origin cookies, storage, and live debugging.
- **Cookies & Storage Suite**: Full CRUD for Cookies, `localStorage`, `sessionStorage`, **IndexedDB** (databases → object stores → JSON records), and **Cache API**.
- **Live Watcher + JS Caller Stack Trace + Freeze Lock**: Hooks `document.cookie` and `Storage.prototype` to show real-time before→after diffs with the exact calling JS stack trace; freeze/lock keys so page scripts (and `Set-Cookie` headers in Extension mode) cannot overwrite or delete them.
- **Auto-Decoder & Token Scanner**: Inline decoding for **JWT** (header, payload, live expiry countdown), **JSON**, **URL-encoded**, and **Base64** values, plus an automatic scanner across cookies, storage, and network headers.
- **Session Vault & Universal Export/Import**: 1-click multi-account profile switcher; export/import **EditThisCookie JSON**, **Netscape `cookies.txt`**, **`Cookie:` header**, **`cURL`**, **Python `requests`**, and **Copi Session Bundle (`.copi.json`)** with optional **AES-256-GCM (WebCrypto)** passphrase encryption for safe mobile ↔ desktop transfer.
- **Lightweight Network & Console Tabs**: Captures `fetch` & `XMLHttpRequest` with headers, body, **Copy as cURL / fetch**, and 1-click **Replay**, plus an interactive JS console (`Alt+Shift+C` toggle, `Ctrl+K` quick search).
- **Obsidian Pookie Shadow DOM UI**: Fully isolated CSS inside Shadow DOM (Dark & Light themes), draggable edge-snapping FAB, resizable mobile bottom-sheet for Via Browser (drag handle 28–96 vh, tap handle or header expand/shrink button for 48↔95 vh, drag below 20 vh to minimize), and resizable floating/docked panel on desktop.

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
