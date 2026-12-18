import { gzipSync } from 'node:zlib';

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

  return `<!DOCTYPE html>
<html lang="id" data-theme="dark">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Copi (Cookie Pookie) v${version} — Universal Cookie, Storage &amp; DevTools</title>
  <meta name="description" content="Inspeksi cookie HttpOnly lintas domain, storage, IndexedDB, live watcher, JWT workbench, session vault AES-256-GCM, HAR/cURL replay, dan diagnostic report dalam satu codebase." />
  <link rel="icon" href="./favicon.ico" sizes="48x48" />
  <link rel="icon" href="./favicon.svg" type="image/svg+xml" />
  <link rel="icon" href="./favicon-32.png" sizes="32x32" type="image/png" />
  <link rel="apple-touch-icon" href="./apple-touch-icon.png" />
  <link rel="manifest" href="./site.webmanifest" />
  <meta name="theme-color" content="#141311" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root {
      --bg: #141311;
      --bg-elev: #1c1a17;
      --bg-panel: #23201c;
      --bg-code: #0e0d0b;
      --ink: #eee7df;
      --ink-muted: #b6aba0;
      --ink-soft: #8f8478;
      --line: #3c362f;
      --line-strong: #574e44;
      --primary: #ffb96e;
      --primary-hover: #ffca90;
      --on-primary: #3b1e00;
      --primary-soft: rgba(255, 185, 110, 0.14);
      --rose: #f472b6;
      --rose-soft: rgba(244, 114, 182, 0.14);
      --green: #a6d496;
      --green-soft: rgba(166, 212, 150, 0.14);
      --sky: #94ccf8;
      --sky-soft: rgba(148, 204, 248, 0.14);
      --red: #ffb4ab;
      --red-soft: rgba(255, 180, 171, 0.14);
      --shadow: 0 22px 60px rgba(0, 0, 0, 0.42), 0 4px 16px rgba(0, 0, 0, 0.25);
      --font-sans: "Plus Jakarta Sans", "Segoe UI", system-ui, -apple-system, sans-serif;
      --font-mono: "JetBrains Mono", ui-monospace, "Cascadia Code", SFMono-Regular, Menlo, Consolas, monospace;
      color-scheme: dark;
    }

    html[data-theme="light"] {
      --bg: #fff8f3;
      --bg-elev: #f7efe8;
      --bg-panel: #efe5dc;
      --bg-code: #1c1916;
      --ink: #1f1b16;
      --ink-muted: #554a3e;
      --ink-soft: #75685b;
      --line: #d8c8b8;
      --line-strong: #baa692;
      --primary: #8b5000;
      --primary-hover: #a86200;
      --on-primary: #ffffff;
      --primary-soft: rgba(139, 80, 0, 0.1);
      --rose: #b83276;
      --rose-soft: rgba(184, 50, 118, 0.1);
      --green: #2c6724;
      --green-soft: rgba(44, 103, 36, 0.1);
      --sky: #155c8d;
      --sky-soft: rgba(21, 92, 141, 0.1);
      --red: #b3261e;
      --red-soft: rgba(179, 38, 30, 0.1);
      --shadow: 0 18px 46px rgba(59, 30, 0, 0.12), 0 4px 12px rgba(59, 30, 0, 0.06);
      color-scheme: light;
    }

    *, *::before, *::after { box-sizing: border-box; }
    html { scroll-behavior: smooth; }

    ::selection { background: var(--primary-soft); color: var(--primary); }
    :focus-visible { outline: 2px solid var(--primary); outline-offset: 2px; border-radius: 6px; }

    body {
      margin: 0;
      background: var(--bg);
      color: var(--ink);
      font-family: var(--font-sans);
      font-size: 15px;
      line-height: 1.62;
      -webkit-font-smoothing: antialiased;
      overflow-x: clip;
    }

    /* Custom scrollbars */
    ::-webkit-scrollbar { width: 10px; height: 10px; }
    ::-webkit-scrollbar-track { background: var(--bg); }
    ::-webkit-scrollbar-thumb { background: var(--line-strong); border-radius: 999px; border: 2px solid var(--bg); }

    a { color: var(--primary); text-underline-offset: 3px; }
    code {
      font-family: var(--font-mono);
      font-size: 0.87em;
      background: var(--bg-panel);
      border: 1px solid var(--line);
      padding: 1px 5px;
      border-radius: 5px;
      overflow-wrap: anywhere;
    }

    .hero > div { min-width: 0; }
    .container {
      width: min(1160px, calc(100% - 40px));
      margin-inline: auto;
    }

    /* Topbar */
    .topbar {
      position: sticky;
      top: 0;
      z-index: 50;
      background: rgba(20, 19, 17, 0.88);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--line);
    }
    html[data-theme="light"] .topbar {
      background: rgba(255, 248, 243, 0.9);
    }
    .topbar-inner {
      display: flex;
      align-items: center;
      gap: 20px;
      height: 62px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      color: var(--ink);
      text-decoration: none;
      font-weight: 800;
      font-size: 19px;
      letter-spacing: -0.03em;
      flex-shrink: 0;
    }
    .brand img { width: 28px; height: 28px; display: block; }
    .brand-ver {
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 600;
      color: var(--primary);
      background: var(--primary-soft);
      padding: 2px 8px;
      border-radius: 999px;
      letter-spacing: 0;
    }
    .nav {
      display: flex;
      align-items: center;
      gap: 4px;
      margin-left: auto;
    }
    .nav a {
      color: var(--ink-muted);
      text-decoration: none;
      font-size: 13.5px;
      font-weight: 500;
      padding: 6px 11px;
      border-radius: 999px;
      transition: color 140ms ease, background-color 140ms ease;
    }
    @media (hover: hover) {
      .nav a:hover { color: var(--ink); background: var(--bg-panel); }
    }
    .top-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }

    /* Buttons */
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      min-height: 40px;
      padding: 0 18px;
      border-radius: 999px;
      border: 1px solid var(--line-strong);
      background: var(--bg-elev);
      color: var(--ink);
      font-family: inherit;
      font-size: 13.5px;
      font-weight: 600;
      text-decoration: none;
      cursor: pointer;
      white-space: nowrap;
      -webkit-tap-highlight-color: transparent;
      transition: background-color 140ms ease, border-color 140ms ease, transform 120ms ease;
    }
    .btn:active { transform: translateY(1px); }
    @media (hover: hover) {
      .btn:hover { background: var(--bg-panel); border-color: var(--ink-soft); }
    }
    .btn.primary {
      background: var(--primary);
      border-color: var(--primary);
      color: var(--on-primary);
    }
    @media (hover: hover) {
      .btn.primary:hover { background: var(--primary-hover); border-color: var(--primary-hover); }
    }
    .btn.sm { min-height: 34px; padding: 0 13px; font-size: 12.5px; }
    .icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 36px;
      height: 36px;
      border-radius: 999px;
      border: 1px solid var(--line);
      background: transparent;
      color: var(--ink-muted);
      cursor: pointer;
      transition: color 140ms ease, background-color 140ms ease;
    }
    @media (hover: hover) {
      .icon-btn:hover { color: var(--ink); background: var(--bg-panel); }
    }

    /* Hero */
    .hero {
      padding: 58px 0 64px;
      display: grid;
      grid-template-columns: minmax(0, 1.02fr) minmax(0, 1.15fr);
      gap: 44px;
      align-items: center;
    }
    .hero-title {
      margin: 0 0 18px;
      font-size: clamp(2.3rem, 4.6vw, 3.6rem);
      line-height: 1.06;
      letter-spacing: -0.035em;
      font-weight: 800;
      text-wrap: balance;
    }
    .hero-lead {
      margin: 0 0 26px;
      color: var(--ink-muted);
      font-size: 16.5px;
      line-height: 1.62;
      max-width: 52ch;
    }
    .hero-cta {
      display: flex;
      gap: 10px;
      flex-wrap: wrap;
      margin-bottom: 24px;
    }
    .hero-specs {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 18px;
      padding-top: 18px;
      border-top: 1px solid var(--line);
      font-size: 12.5px;
      color: var(--ink-soft);
      font-variant-numeric: tabular-nums;
    }
    .hero-specs b { color: var(--ink); font-weight: 600; }

    /* Interactive Copi Workbench Preview */
    .workbench {
      background: #171513;
      color: #eee7df;
      border: 1px solid #443d35;
      border-radius: 22px;
      box-shadow: var(--shadow);
      overflow: hidden;
      min-width: 0;
    }
    .wb-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 10px 14px;
      background: #1f1c19;
      border-bottom: 1px solid #3a342d;
    }
    .wb-brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-weight: 700;
      font-size: 14px;
    }
    .wb-brand img { width: 18px; height: 18px; }
    .wb-mode {
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 999px;
      background: rgba(166, 212, 150, 0.16);
      color: #b7e2a8;
    }
    .wb-mask-btn {
      margin-left: auto;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 26px;
      padding: 0 10px;
      border-radius: 999px;
      border: 1px solid #4f463d;
      background: #282420;
      color: #d6cbc0;
      font-family: inherit;
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .wb-mask-btn[aria-pressed="true"] {
      background: rgba(255, 185, 110, 0.18);
      border-color: #ffb96e;
      color: #ffb96e;
    }
    .wb-tabs {
      display: flex;
      gap: 2px;
      padding: 0 10px;
      background: #1f1c19;
      border-bottom: 1px solid #3a342d;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .wb-tabs::-webkit-scrollbar { display: none; }
    .wb-tab {
      border: none;
      background: transparent;
      color: #a99d90;
      font-family: inherit;
      font-size: 12px;
      font-weight: 600;
      padding: 9px 10px;
      border-bottom: 2px solid transparent;
      cursor: pointer;
      white-space: nowrap;
      transition: color 120ms ease;
    }
    .wb-tab:hover { color: #eee7df; }
    .wb-tab[aria-selected="true"] {
      color: #ffb96e;
      border-bottom-color: #ffb96e;
    }
    .wb-body {
      padding: 14px;
      min-height: 292px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .wb-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      padding: 9px 11px;
      background: #201d1a;
      border: 1px solid #363029;
      border-radius: 10px;
    }
    .wb-name { font-family: var(--font-mono); font-size: 12px; font-weight: 600; color: #f6efe7; }
    .wb-val {
      font-family: var(--font-mono);
      font-size: 11.5px;
      color: #b7aca0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      margin-top: 2px;
    }
    .wb-tags { display: flex; gap: 4px; flex-wrap: wrap; margin-top: 5px; }
    .tag {
      font-family: var(--font-mono);
      font-size: 10px;
      font-weight: 600;
      padding: 1px 6px;
      border-radius: 6px;
      background: #2e2924;
      color: #d6cbc0;
    }
    .tag.amber { background: rgba(255, 185, 110, 0.16); color: #ffb96e; }
    .tag.green { background: rgba(166, 212, 150, 0.16); color: #b7e2a8; }
    .tag.sky { background: rgba(148, 204, 248, 0.16); color: #a7d5fa; }
    .tag.rose { background: rgba(244, 114, 182, 0.16); color: #f797c8; }
    .tag.red { background: rgba(255, 180, 171, 0.18); color: #ffb4ab; }
    .wb-pre {
      margin: 0;
      padding: 11px 12px;
      border-radius: 10px;
      background: #0e0d0b;
      border: 1px solid #332d27;
      font-family: var(--font-mono);
      font-size: 11.5px;
      line-height: 1.55;
      color: #dfd6cc;
      overflow-x: auto;
      white-space: pre;
    }
    .wb-note {
      font-size: 12px;
      color: #a99d90;
      margin: 0;
    }

    /* Section scaffold */
    section { padding: 68px 0; border-top: 1px solid var(--line); }
    .sec-head { max-width: 68ch; margin-bottom: 36px; }
    .sec-title {
      margin: 0 0 10px;
      font-size: clamp(1.65rem, 3vw, 2.25rem);
      line-height: 1.15;
      letter-spacing: -0.025em;
      font-weight: 800;
      text-wrap: balance;
    }
    .sec-desc { margin: 0; color: var(--ink-muted); font-size: 15.5px; }

    /* Runtime comparison table */
    .table-wrap {
      overflow-x: auto;
      border: 1px solid var(--line);
      border-radius: 16px;
      background: var(--bg-elev);
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13.5px;
      text-align: left;
    }
    th, td {
      padding: 13px 16px;
      border-bottom: 1px solid var(--line);
      vertical-align: top;
    }
    tr:last-child td { border-bottom: none; }
    th {
      font-size: 12px;
      font-weight: 700;
      color: var(--ink-muted);
      background: var(--bg-panel);
      white-space: nowrap;
    }
    td b { color: var(--ink); }
    .yes { color: var(--green); font-weight: 600; }
    .partial { color: var(--primary); font-weight: 600; }
    .no { color: var(--ink-soft); }

    /* Editorial deep-dive module rows (alternating split, no uniform card grid) */
    .module-list { display: flex; flex-direction: column; }
    .module-row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.04fr);
      gap: 44px;
      align-items: start;
      padding: 40px 0;
      border-top: 1px solid var(--line);
    }
    .module-row:first-child { border-top: none; padding-top: 8px; }
    .module-row.flip .module-copy { order: 2; }
    .module-row.flip .module-art { order: 1; }
    .module-copy, .module-art { min-width: 0; max-width: 100%; }
    .module-name {
      margin: 0 0 8px;
      font-size: 24px;
      font-weight: 700;
      letter-spacing: -0.02em;
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .module-summary {
      margin: 0 0 16px;
      color: var(--ink-muted);
      font-size: 15px;
      max-width: 58ch;
    }
    .feature-ul {
      margin: 0;
      padding-left: 18px;
      color: var(--ink);
      font-size: 14px;
      display: flex;
      flex-direction: column;
      gap: 7px;
    }
    .feature-ul li::marker { color: var(--primary); }
    .feature-ul span { color: var(--ink-muted); }

    .code-pane {
      background: var(--bg-code);
      color: #e6ddd4;
      border: 1px solid var(--line);
      border-radius: 14px;
      overflow: hidden;
      min-width: 0;
      max-width: 100%;
    }
    .code-pane-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 8px 13px;
      background: rgba(255, 255, 255, 0.04);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      font-family: var(--font-mono);
      font-size: 11px;
      color: #b7aca0;
    }
    .code-pane pre {
      margin: 0;
      padding: 14px;
      font-family: var(--font-mono);
      font-size: 12px;
      line-height: 1.6;
      overflow-x: auto;
      white-space: pre;
    }
    .k { color: #ffb96e; }
    .s { color: #a6d496; }
    .c { color: #8c8175; }
    .p { color: #f472b6; }
    .b { color: #94ccf8; }

    /* Global quality strip */
    .global-strip {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 28px;
      padding: 28px 0 0;
      margin-top: 20px;
      border-top: 1px solid var(--line);
    }
    .global-item { min-width: 0; }
    .global-item h3 { margin: 0 0 6px; font-size: 15.5px; font-weight: 700; }
    .global-item p { margin: 0; font-size: 13.5px; color: var(--ink-muted); }

    /* Bookmarklet Generator */
    .gen-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
      gap: 24px;
    }
    .gen-box {
      background: var(--bg-elev);
      border: 1px solid var(--line);
      border-radius: 18px;
      padding: 22px;
      min-width: 0;
    }
    .gen-box h3 { margin: 0 0 6px; font-size: 17px; font-weight: 700; }
    .gen-box p { margin: 0 0 14px; font-size: 13.5px; color: var(--ink-muted); }
    .pill-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; }
    .metric-pill {
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      color: var(--primary);
      background: var(--primary-soft);
      border: 1px solid var(--line);
      padding: 4px 11px;
      border-radius: 999px;
    }
    input[type="text"], textarea {
      width: 100%;
      background: var(--bg-code);
      color: #f0e8df;
      border: 1px solid var(--line-strong);
      border-radius: 10px;
      padding: 10px 12px;
      font-family: var(--font-mono);
      font-size: 12px;
      caret-color: var(--primary);
    }
    textarea { min-height: 98px; margin-top: 10px; resize: vertical; line-height: 1.5; }
    .btn-row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; align-items: center; }

    /* Install guides */
    .install-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 24px;
    }
    .install-block {
      border-top: 2px solid var(--line-strong);
      padding-top: 18px;
      min-width: 0;
    }
    .install-block.highlight { border-top-color: var(--primary); }
    .install-block h3 { margin: 0 0 8px; font-size: 17.5px; font-weight: 700; }
    .install-block ol {
      margin: 0 0 14px;
      padding-left: 19px;
      font-size: 14px;
      color: var(--ink-muted);
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .install-block ol b { color: var(--ink); }
    .url-bar {
      display: flex;
      gap: 8px;
      align-items: center;
      background: var(--bg-elev);
      border: 1px solid var(--line);
      border-radius: 10px;
      padding: 7px 7px 7px 11px;
      margin-bottom: 8px;
      min-width: 0;
      max-width: 100%;
    }
    .url-bar span {
      font-family: var(--font-mono);
      font-size: 11.5px;
      color: var(--ink-muted);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      flex: 1;
      min-width: 0;
    }

    footer {
      border-top: 1px solid var(--line);
      padding: 30px 0 42px;
      color: var(--ink-soft);
      font-size: 13px;
    }
    .footer-inner {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
    }
    .footer-links { display: flex; gap: 18px; flex-wrap: wrap; }
    .footer-links a { color: var(--ink-muted); text-decoration: none; }
    .footer-links a:hover { color: var(--ink); }

    @media (max-width: 960px) {
      .hero { grid-template-columns: 1fr; padding-top: 38px; gap: 32px; }
      .module-row, .gen-grid, .install-grid, .global-strip { grid-template-columns: 1fr; gap: 22px; }
      .module-row.flip .module-copy { order: 1; }
      .module-row.flip .module-art { order: 2; }
      .nav { display: none; }
    }
    @media (max-width: 560px) {
      .container { width: calc(100% - 28px); }
      .topbar-inner { gap: 10px; }
      .top-actions .btn { min-height: 34px; padding: 0 12px; font-size: 12px; }
      section { padding: 50px 0; }
      .module-row { padding: 30px 0; }
    }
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
        <a href="#runtime">Runtime</a>
        <a href="#modules">8 Modul</a>
        <a href="#bookmarklet">Bookmarklet</a>
        <a href="#install">Cara Pasang</a>
      </nav>
      <div class="top-actions">
        <button id="themeBtn" class="icon-btn" type="button" aria-label="Ganti tema terang atau gelap" title="Ganti tema">
          <svg id="themeIcon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="4"></circle>
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"></path>
          </svg>
        </button>
        <a class="btn primary sm" href="${releasesLatestUrl}">Releases</a>
      </div>
    </div>
  </header>

  <main id="top">
    <div class="container">
      <div class="hero">
        <div>
          <h1 class="hero-title">Copi — Cookie, Storage &amp; Session DevTools yang beneran lengkap.</h1>
          <p class="hero-lead">
            Satu codebase untuk <b>Extension MV3</b> (Chrome &amp; Firefox), <b>Userscript Via Browser</b>, <b>Tampermonkey</b>, dan <b>Bookmarklet</b>. Inspeksi cookie <code>HttpOnly</code> lintas domain, lacak perubahan storage lengkap dengan stack trace, tamper JWT lokal, sampai replay cURL dan export <code>.har</code>.
          </p>
          <div class="hero-cta">
            <a class="btn primary" href="${releasesLatestUrl}">Unduh Rilis v${version}</a>
            <a class="btn" href="#bookmarklet">Generator Bookmarklet</a>
            <a class="btn" href="#modules">Jelajahi 8 Modul</a>
          </div>
          <div class="hero-specs">
            <span><b>${fmtKb(gzipBytes)}</b> gzip bundle</span>
            <span><b>8</b> tab kerja aktif</span>
            <span><b>10</b> format export</span>
            <span><b>AES-256-GCM</b> vault lokal</span>
            <span><b>0</b> dependency luar selain Preact</span>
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
          <h2 class="sec-title">Satu codebase, empat mode runtime otomatis</h2>
          <p class="sec-desc">Copi mendeteksi lingkungan saat dijalankan lalu menyalakan adapter yang sesuai—dari akses penuh <code>chrome.cookies</code> di extension sampai mode ringan <code>@grant none</code> di Via Browser Android.</p>
        </div>

        <div class="table-wrap">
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
                <td><b>Live Watcher, Network, WS &amp; Console Hook</b></td>
                <td class="yes">Ya (via In-Page Overlay)</td>
                <td class="yes">Ya</td>
                <td class="yes">Ya (<code>@grant none</code>)</td>
                <td class="yes">Ya (bisa kena CSP)</td>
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
                <td class="yes">Resize 28–96 vh + tap 3 jari</td>
                <td class="yes">Resize 28–96 vh</td>
              </tr>
              <tr>
                <td><b>Ukuran artefak build v${version}</b></td>
                <td>ZIP Chrome / Firefox</td>
                <td><code>copi.user.js</code></td>
                <td><code>&lt;1 KB</code> loader / self-contained</td>
                <td><code>${fmtKb(rawBytes)}</code> (${fmtKb(gzipBytes)} gz)</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <section id="modules">
      <div class="container">
        <div class="sec-head">
          <h2 class="sec-title">Penjelasan mendalam tiap bagian Extension</h2>
          <p class="sec-desc">Semua 8 tab berada di dalam Shadow DOM terisolasi sehingga CSS halaman target tidak pernah merusak panel Copi, dan sebaliknya.</p>
        </div>

        <div class="module-list">
          <article class="module-row">
            <div class="module-copy">
              <h3 class="module-name">Cookies &amp; Security Audit <span class="tag amber">Tab 1</span></h3>
              <p class="module-summary">Manajer cookie lintas domain dengan proteksi anti-salah hapus dan pemindai konfigurasi keamanan otomatis.</p>
              <ul class="feature-ul">
                <li><b>Filter lengkap</b> <span>— All, <code>HttpOnly</code>, <code>Secure</code>, <code>JWT</code>, <code>&lt;24h</code> (segera kedaluwarsa), <code>Frozen</code>, dan <code>Audit</code>.</span></li>
                <li><b>Bulk actions cepat</b> <span>— perpanjang expiry <code>+30d</code>, set <code>+Secure</code>, ubah <code>SameSite</code> (<code>Lax</code>/<code>Strict</code>/<code>None+Secure</code>), copy header, atau hapus masal.</span></li>
                <li><b>Audit skor 0–100 &amp; header 4 KB</b> <span>— menandai <code>SameSite=None</code> tanpa <code>Secure</code>, cookie auth tanpa <code>HttpOnly</code>, JWT <code>alg:none</code>, dan nama duplikat per domain.</span></li>
                <li><b><code>[Auto-Backup]</code> otomatis</b> <span>— sebelum Clear Cookies, Clear Unprotected, atau Hard Reset, Copi menyimpan 3 snapshot terakhir di Vault plus Undo toast.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>cookie-audit.report</span><span>score 68/100</span></div>
                <pre><span class="k">[CRITICAL]</span> auth_jwt — missing HttpOnly flag
<span class="k">[WARN]</span>     prefs    — SameSite=None without Secure
<span class="b">[INFO]</span>     Header   — 3,842 B / 4,096 B typical limit
<span class="s">[BACKUP]</span>   Saved "[Auto-Backup] Before Clear" to Vault</pre>
              </div>
            </div>
          </article>

          <article class="module-row flip">
            <div class="module-copy">
              <h3 class="module-name">Storage, IndexedDB &amp; Cache API <span class="tag sky">Tab 2</span></h3>
              <p class="module-summary">Empat media penyimpanan browser dalam satu panel dengan meteran kuota dan export JSON penuh.</p>
              <ul class="feature-ul">
                <li><b><code>localStorage</code> &amp; <code>sessionStorage</code></b> <span>— CRUD instan, freeze key agar tidak tertimpa halaman, dan progress bar pemakaian terhadap estimasi kuota ~5 MB.</span></li>
                <li><b>IndexedDB browser &amp; editor</b> <span>— jelajahi database, object store, edit atau <code>Put</code> record JSON (mendukung <i>out-of-line keys</i>), serta filter lokal.</span></li>
                <li><b>Export JSON Store &amp; Full DB</b> <span>— unduh satu object store atau seluruh database IndexedDB ke file <code>.json</code> dalam sekali klik.</span></li>
                <li><b>Cache API inspector</b> <span>— periksa daftar bucket dan URL respons tersimpan beserta status dan ukuran, lalu hapus bucket atau entri yang basi.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>copi-idb-db-app_state.json</span><span>2 stores</span></div>
                <pre>{
  <span class="b">"database"</span>: <span class="s">"app_state"</span>,
  <span class="b">"version"</span>: <span class="k">3</span>,
  <span class="b">"stores"</span>: {
    <span class="b">"sessions"</span>: [{ <span class="b">"key"</span>: <span class="s">"current"</span>, <span class="b">"value"</span>: { <span class="b">"role"</span>: <span class="s">"admin"</span> } }],
    <span class="b">"drafts"</span>: []
  }
}</pre>
              </div>
            </div>
          </article>

          <article class="module-row">
            <div class="module-copy">
              <h3 class="module-name">Live Watcher &amp; Freeze Lock <span class="tag sky">Tab 3</span></h3>
              <p class="module-summary">Ketahui script mana yang diam-diam mengubah atau menghapus cookie dan storage saat halaman berjalan.</p>
              <ul class="feature-ul">
                <li><b>Diff real-time <i>before → after</i></b> <span>— memantau mutasi <code>document.cookie</code>, <code>localStorage</code>, dan <code>sessionStorage</code> (serta event <code>HttpOnly</code> di mode Extension).</span></li>
                <li><b>JS Caller Stack Trace</b> <span>— menyaring frame internal Copi agar baris pemanggil pertama langsung menunjuk file aplikasi target.</span></li>
                <li><b>Freeze Lock per-domain</b> <span>— kunci nilai key atau kunci sebagai terhapus (<i>absent</i>) sehingga script halaman maupun header <code>Set-Cookie</code> di Extension diblokir dan dicatat sebagai <code>blocked</code>.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>watcher.stream</span><span>1 blocked</span></div>
                <pre><span class="k">14:02:11</span> [cookie]   session_id  <span class="p">SET</span>
  before: <span class="c">"(absent)"</span>
  after : <span class="s">"sess_9f2a..."</span>
  caller: <span class="b">auth.bundle.js:142:18</span>

<span class="k">14:02:14</span> [local]    debug_mode  <span class="k">BLOCKED</span> (frozen = "true")</pre>
              </div>
            </div>
          </article>

          <article class="module-row flip">
            <div class="module-copy">
              <h3 class="module-name">Auto-Decoder, JWT Workbench &amp; Token Scanner <span class="tag rose">Tab 4</span></h3>
              <p class="module-summary">Deteksi token otomatis di seluruh permukaan browser dan workbench untuk memeriksa atau memodifikasi JWT secara lokal.</p>
              <ul class="feature-ul">
                <li><b>Auto-Decoder ketat UTF-8</b> <span>— otomatis mengenali JWT, JSON, URL-encoded JSON, dan Base64 tanpa false-positive mojibake pada string acak.</span></li>
                <li><b>JWT Workbench (v${version})</b> <span>— hitung mundur masa aktif <code>exp</code>, Copy Header / Copy Payload terpisah, editor JSON untuk header &amp; payload, tombol <code>Set alg: none</code>, dan re-encode UTF-8 (ditandai jelas <i>unsigned / unverified</i> untuk uji lokal).</span></li>
                <li><b>Token Scanner lintas sumber</b> <span>— mengumpulkan JWT, <code>Bearer</code>, <code>CSRF</code>, dan API key dari cookies, storage, serta header request network ke satu daftar.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>jwt-workbench</span><span>unsigned · local test</span></div>
                <pre>{ <span class="b">"alg"</span>: <span class="p">"none"</span>, <span class="b">"typ"</span>: <span class="s">"JWT"</span> }
{ <span class="b">"sub"</span>: <span class="s">"pookie_01"</span>, <span class="b">"role"</span>: <span class="s">"tester"</span>, <span class="b">"exp"</span>: <span class="k">1893456000</span> }

<span class="c">// Output re-encode (signature dikosongkan untuk alg:none):</span>
<span class="s">eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0</span>.<span class="b">eyJzdWIiOiJwb29raWVfMDEi...</span>.</pre>
              </div>
            </div>
          </article>

          <article class="module-row">
            <div class="module-copy">
              <h3 class="module-name">Session Vault, Flow Diff &amp; Enkripsi <span class="tag green">Tab 5</span></h3>
              <p class="module-summary">Ganti akun dalam satu klik, bandingkan efek login/logout terhadap sesi, dan kirim bundle secara aman antar HP dan laptop.</p>
              <ul class="feature-ul">
                <li><b>Multi-account switcher</b> <span>— simpan snapshot lengkap (cookie + <code>localStorage</code> + <code>sessionStorage</code>) lalu terapkan kembali ke origin target kapan saja.</span></li>
                <li><b>Capture Flow Diff (v${version})</b> <span>— klik <b>Capture Flow</b>, lakukan aksi di web (login, ganti tenant, checkout), lalu klik <b>Show Flow Diff</b> untuk melihat perubahan sebelum → sesudah secara presisi.</span></li>
                <li><b>10 format Export &amp; AES-256-GCM</b> <span>— Bundle <code>.copi.json</code>, JSON EditThisCookie, Netscape <code>cookies.txt</code>, Header, cURL, Python <code>requests</code>, Playwright, Puppeteer, Go, dan PowerShell. Enkripsi opsional via WebCrypto <code>PBKDF2-SHA256</code>.</span></li>
                <li><b>Load File &amp; preview validasi</b> <span>— pilih file langsung dari penyimpanan HP/laptop; Copi langsung menghitung jumlah cookie/storage atau mendeteksi enkripsi sebelum tombol Import ditekan.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>flow-diff · baseline → live</span><span>3 changes</span></div>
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
              <h3 class="module-name">Network, WebSocket &amp; Mock/Block <span class="tag amber">Tab 6</span></h3>
              <p class="module-summary">Inspeksi lalu lintas <code>fetch</code>, <code>XMLHttpRequest</code>, dan <code>WebSocket</code> tanpa perlu DevTools desktop.</p>
              <ul class="feature-ul">
                <li><b>Paste cURL → Edit &amp; Replay</b> <span>— tempel perintah <code>curl</code> dari mana saja, parser otomatis mengisi method, URL, headers JSON, dan body untuk dikirim ulang di sesi browser aktif.</span></li>
                <li><b>Export <code>.har</code> 1.2</b> <span>— simpan seluruh log HTTP sebagai file HAR standar agar bisa dibuka di Chrome DevTools, Postman, atau Charles.</span></li>
                <li><b>Rule Block / Mock JSON persisten</b> <span>— cegat request <code>fetch</code> maupun <code>XHR</code>, kembalikan status dan body JSON palsu; seluruh aturan tersimpan di <code>CopiSettings</code> dan bertahan saat reload.</span></li>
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
              <h3 class="module-name">Console &amp; Uncaught Errors <span class="tag red">Tab 7</span></h3>
              <p class="module-summary">REPL JavaScript lengkap dengan perekam error yang tetap menangkap crash saat kamu menguji situs di HP.</p>
              <ul class="feature-ul">
                <li><b>Tangkap <code>window.onerror</code> &amp; <code>unhandledrejection</code></b> <span>— selain membungkus <code>console.log/info/warn/error</code>, error runtime dan Promise gagal otomatis terekam dan dilepas rapi saat uninstall.</span></li>
                <li><b>Filter level &amp; search bar</b> <span>— saring cepat antara <code>all</code>, <code>log</code>, <code>info</code>, <code>warn</code>, <code>error</code>, dan <code>result</code>.</span></li>
                <li><b>Copy &amp; export <code>.log</code></b> <span>— salin hasil filter ke clipboard atau unduh file teks ber-timestamp.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>copi-console.log</span><span>filter: error</span></div>
                <pre>[14:04:01] <span class="p">[ERROR]</span> [Uncaught Error] TypeError: Cannot read properties of undefined
[14:04:03] <span class="p">[ERROR]</span> [Unhandled Rejection] HTTP 401 on /api/me</pre>
              </div>
            </div>
          </article>

          <article class="module-row flip">
            <div class="module-copy">
              <h3 class="module-name">Tools, Diagnostic Report &amp; Backup <span class="tag green">Tab 8</span></h3>
              <p class="module-summary">Kumpulan utilitas harian, pembuat laporan bug sekali klik, dan backup konfigurasi menyeluruh.</p>
              <ul class="feature-ul">
                <li><b>Element Picker &amp; Copy Unlocker</b> <span>— sentuh elemen untuk mengambil CSS selector, XPath, <code>outerHTML</code>, sembunyikan, atau hapus; buka kunci blokir seleksi teks &amp; klik kanan.</span></li>
                <li><b>Quick Snippets + Auto-Run per domain</b> <span>— simpan skrip JS sendiri, jadwalkan jalan otomatis di domain tertentu, atau pulihkan 4 preset bawaan kapan saja.</span></li>
                <li><b>Diagnostic Report (<code>.md</code> / <code>.json</code>)</b> <span>— gabungkan info environment, skor audit cookie, temuan token (otomatis tersamar saat <i>Mask Secrets</i> aktif), error console, dan request HTTP gagal ke satu file siap lampirkan ke issue/PR.</span></li>
                <li><b>Export / Import Settings</b> <span>— backup <code>protectedDomains</code>, <code>freezeRules</code>, <code>mockRules</code>, <code>snippets</code>, dan preferensi UI dalam satu file <code>.json</code>.</span></li>
              </ul>
            </div>
            <div class="module-art">
              <div class="code-pane">
                <div class="code-pane-head"><span>copi-report-app.md</span><span>secrets masked</span></div>
                <pre><span class="b"># Copi Diagnostic Report — app.example.com</span>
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
            <h3>Mask Secrets &amp; Auto-Refresh</h3>
            <p>Satu tombol di header menyamarkan nilai cookie, storage, token, dan Auto-Decoder saat screenshot (tombol Copy tetap menyalin nilai asli). Toggle <code>Auto</code>/<code>LIVE</code> me-refresh tiap 2 detik hanya ketika tab aktif.</p>
          </div>
          <div class="global-item">
            <h3>Persistensi UI &amp; Mobile Safe-Area</h3>
            <p>Dock, tab aktif, ukuran panel, posisi FAB, dan tinggi bottom-sheet otomatis tersimpan serta di-clamp ulang saat layar HP diputar. Padding bawah mengikuti <code>env(safe-area-inset-bottom)</code>.</p>
          </div>
          <div class="global-item">
            <h3>Command Palette &amp; Hide FAB</h3>
            <p>Tekan <code>Ctrl+K</code> untuk berpindah tab, mencari cookie, atau menyembunyikan tombol mengambang sementara (di HP pulihkan lewat <b>tap 3 jari</b>, di desktop <code>Alt+Shift+C</code>).</p>
          </div>
        </div>
      </div>
    </section>

    <section id="bookmarklet">
      <div class="container">
        <div class="sec-head">
          <h2 class="sec-title">Generator Bookmarklet Interaktif</h2>
          <p class="sec-desc">Gunakan mode Loader agar bookmark tetap pendek dan selalu mengambil versi terbaru, atau mode Inline untuk penggunaan 100% offline.</p>
        </div>

        <div class="pill-row">
          <span class="metric-pill">copi.min.js: ${fmtKb(rawBytes)}</span>
          <span class="metric-pill">gzip: ${fmtKb(gzipBytes)}</span>
          <span class="metric-pill">inline URI: ${fmtKb(inlineBytes)}</span>
        </div>

        <div class="gen-grid">
          <div class="gen-box">
            <h3>Loader Bookmarklet (Direkomendasikan)</h3>
            <p>Tempel URL tempat <code>copi.min.js</code> di-host (default GitHub Pages publik, atau server lokal seperti <code>http://localhost:8080/dist/standalone/copi.min.js</code>).</p>
            <input id="hostUrl" type="text" value="${defaultStandaloneUrl}" aria-label="URL host copi.min.js" />
            <textarea id="loaderOut" readonly aria-label="Kode Loader Bookmarklet"></textarea>
            <div class="btn-row">
              <a id="dragLoader" class="btn primary sm" href="#">Drag: Copi</a>
              <button id="copyLoader" class="btn sm" type="button">Copy Loader</button>
            </div>
          </div>

          <div class="gen-box">
            <h3>Inline Self-Contained (Offline)</h3>
            <p>Seluruh kode Copi dibungkus di dalam URL bookmark. Catatan: sebagian browser HP membatasi panjang bookmark (~64–100 KB), jadi untuk Android lebih disarankan Userscript Via.</p>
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
          <h2 class="sec-title">Cara pasang di semua browser</h2>
          <p class="sec-desc">Pilih mode sesuai perangkat yang kamu pakai. Untuk debug di HP Android, <b>Via Browser Userscript</b> paling stabil dan tahan CSP.</p>
        </div>

        <div class="install-grid">
          <div class="install-block highlight">
            <h3>Via Browser (Android) — Userscript</h3>
            <ol>
              <li>Salin URL di bawah, lalu impor melalui <b>Via → Settings → Scripts → Add (+)</b>.</li>
              <li>Gunakan <b><code>copi.via.user.js</code></b> (self-contained, <code>@grant none</code>, tahan CSP) atau <b><code>copi.via-loader.user.js</code></b> (&lt;1 KB jika paste buffer Via terbatas).</li>
              <li>Seret garis atas bottom-sheet (28–96 vh) untuk memperbesar/memperkecil, tap garis atau ikon panah di header untuk toggle 48↔95 vh, atau seret ke bawah 20 vh untuk minimize.</li>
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
            <h3>Chrome, Edge, Brave, Kiwi &amp; Mises (MV3)</h3>
            <ol>
              <li>Unduh <code>copi-extension-chrome-v${version}.zip</code> dari halaman Releases lalu ekstrak foldernya.</li>
              <li>Buka <code>chrome://extensions</code> dan aktifkan <b>Developer mode</b>.</li>
              <li>Klik <b>Load unpacked</b> lalu pilih folder hasil ekstrak. Gunakan <b>Popup</b>, <b>In-Page Overlay</b>, atau <b>Full Dashboard Tab</b>.</li>
            </ol>
            <a class="btn sm" href="${releasesLatestUrl}">Buka GitHub Releases</a>
          </div>

          <div class="install-block">
            <h3>Firefox Desktop &amp; Android (MV3)</h3>
            <ol>
              <li>Unduh <code>copi-extension-firefox-v${version}.zip</code> dari halaman Releases.</li>
              <li>Buka <code>about:debugging</code> → <b>This Firefox</b> → <b>Load Temporary Add-on</b>.</li>
              <li>Pilih <code>manifest.json</code> dari folder hasil ekstrak untuk akses <code>browser.cookies</code> penuh.</li>
            </ol>
          </div>

          <div class="install-block">
            <h3>Tampermonkey &amp; Violentmonkey</h3>
            <ol>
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
      <span><b>Copi (Cookie Pookie)</b> v${version} — Lisensi MIT · josskixg</span>
      <div class="footer-links">
        <a href="${repoUrl}">GitHub Repo</a>
        <a href="${releasesLatestUrl}">Releases</a>
        <a href="./copi.min.js">copi.min.js</a>
        <a href="./copi.via.user.js">copi.via.user.js</a>
      </div>
    </div>
  </footer>

  <script>
    const INLINE_URI = ${JSON.stringify(inlineCode)};

    // Theme toggle (persisted)
    const html = document.documentElement;
    const themeBtn = document.getElementById('themeBtn');
    const savedTheme = localStorage.getItem('copi_pages_theme');
    if (savedTheme === 'light' || savedTheme === 'dark') {
      html.setAttribute('data-theme', savedTheme);
    }
    themeBtn.addEventListener('click', () => {
      const next = html.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      html.setAttribute('data-theme', next);
      localStorage.setItem('copi_pages_theme', next);
    });

    // Copy helper with inline label feedback (no alert dialogs)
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

    // Interactive Workbench Preview
    let masked = false;
    let activeWb = 'cookies';
    const mask = (v) => (!masked ? v : v.length <= 6 ? '•'.repeat(v.length) : v.slice(0, 4) + '…•••• (' + v.length + ')');

    const wbBody = document.getElementById('wbBody');
    const wbMaskBtn = document.getElementById('wbMaskBtn');

    function renderWb() {
      const jwtVal = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJwb29raWVfMDEiLCJyb2xlIjoiYWRtaW4ifQ.demo';
      const views = {
        cookies: \`
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">auth_jwt</div><div class="wb-val">\${mask(jwtVal)}</div><div class="wb-tags"><span class="tag amber">HttpOnly</span><span class="tag sky">Secure</span><span class="tag rose">JWT Valid</span><span class="tag green">&lt;24h</span></div></div><span style="font-size:10.5px;color:#8f8478">.app.example.com</span></div>
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">csrf_token</div><div class="wb-val">\${mask('c7f91a2e8b4031d9')}</div><div class="wb-tags"><span class="tag sky">Frozen</span><span class="tag">SameSite:lax</span></div></div><span style="font-size:10.5px;color:#8f8478">example.com</span></div>
          <p class="wb-note">Bulk flags (+Secure, Lax, Strict, None), Audit skor 0–100, dan [Auto-Backup] otomatis sebelum Clear.</p>\`,
        storage: \`
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">localStorage · user_profile</div><div class="wb-val">\${mask('{"id":42,"plan":"pro"}')}</div><div class="wb-tags"><span class="tag green">1.4 KB / ~5 MB</span></div></div></div>
          <pre class="wb-pre">IndexedDB: app_state (v3)
  sessions (1 row)  → export .json / Full DB
  drafts   (0 rows) → Put JSON record</pre>\`,
        watcher: \`
          <pre class="wb-pre">14:02:11 [cookie]  session_id  SET
  before: (absent)
  after : \${mask('sess_9f2a7c18')}
  caller: auth.bundle.js:142:18

14:02:14 [local]   debug_mode  BLOCKED (frozen)</pre>
          <p class="wb-note">Frame internal Copi otomatis disaring agar stack trace langsung menunjuk kode aplikasi.</p>\`,
        tokens: \`
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">JWT · cookie: auth_jwt</div><div class="wb-val">\${mask(jwtVal)}</div><div class="wb-tags"><span class="tag green">Expires in 2h</span><span class="tag amber">Tamper / Edit</span><span class="tag">alg: none</span></div></div></div>
          <pre class="wb-pre">\${masked ? '••• Masked — click Copy for original •••' : '{\\n  "sub": "pookie_01",\\n  "role": "admin",\\n  "scope": ["cookies", "vault"]\\n}'}</pre>\`,
        vault: \`
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">Admin Account · app.example.com</div><div class="wb-tags"><span class="tag green">12 cookies</span><span class="tag">4 localStorage</span><span class="tag rose">AES-256-GCM</span></div></div><span class="tag amber">Apply</span></div>
          <pre class="wb-pre">Flow Diff (Baseline → Live):
  + [ADDED]   cookie: auth_jwt
  ~ [CHANGED] localStorage: cart_count ("0" → "2")</pre>\`,
        network: \`
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">POST /api/v1/checkout</div><div class="wb-tags"><span class="tag green">200</span><span class="tag">48ms</span><span class="tag sky">fetch</span></div></div><span class="tag amber">Replay</span></div>
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">GET /api/v1/profile</div><div class="wb-tags"><span class="tag amber">MOCK</span><span class="tag">2ms</span></div></div><span class="tag">.har 1.2</span></div>
          <p class="wb-note">Paste perintah cURL untuk di-load ke Edit &amp; Replay. Mock/Block rules otomatis tersimpan.</p>\`,
        console: \`
          <pre class="wb-pre">[14:04:01] ERROR [Uncaught Error] TypeError: undefined
[14:04:03] ERROR [Unhandled Rejection] HTTP 401
[14:04:05] LOG   &gt; document.cookie.length
           =&gt; 248</pre>
          <p class="wb-note">Dilengkapi filter level (log/info/warn/error/result), search, Copy, dan export .log.</p>\`,
        tools: \`
          <div class="wb-row"><div style="min-width:0;flex:1"><div class="wb-name">Diagnostic Report &amp; Settings Backup</div><div class="wb-tags"><span class="tag green">Report .md/.json</span><span class="tag amber">Export Settings</span><span class="tag sky">Import Settings</span></div></div></div>
          <p class="wb-note">Element Picker (CSS/XPath/outerHTML), Quick Snippets auto-run per domain, Copy Unlocker, dan Service Worker reset.</p>\`,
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

    renderWb();

    // Bookmarklet generator
    const hostInput = document.getElementById('hostUrl');
    const loaderOut = document.getElementById('loaderOut');
    const dragLoader = document.getElementById('dragLoader');
    const inlineOut = document.getElementById('inlineOut');
    const dragInline = document.getElementById('dragInline');

    function updateLoader() {
      const url = hostInput.value.trim();
      const snippet = "javascript:(()=>{if(window.__COPI__){window.__COPI__.toggle();return;}const s=document.createElement('script');s.src=" + JSON.stringify(url) + "+'?t='+Date.now();s.onerror=()=>alert('Copi gagal dimuat (kemungkinan terblokir CSP). Gunakan copi.via.user.js di Via Scripts atau Extension.');document.head.appendChild(s);})();";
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
    });
  </script>
</body>
</html>`;
}
