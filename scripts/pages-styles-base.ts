export const PAGES_CSS_BASE = `    :root {
      --bg: #141311;
      --bg-elev: #1c1a17;
      --bg-panel: #24211d;
      --bg-code: #0e0d0b;
      --ink: #eee7df;
      --ink-muted: #b9aea2;
      --ink-soft: #968b7f;
      --line: #3d3730;
      --line-strong: #5a5046;
      --primary: #ffb96e;
      --primary-hover: #ffcb94;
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
      --shadow: 0 24px 64px rgba(0, 0, 0, 0.44), 0 6px 18px rgba(0, 0, 0, 0.28);
      --font-display: "Bricolage Grotesque", "Segoe UI", system-ui, sans-serif;
      --font-sans: "IBM Plex Sans", "Segoe UI", system-ui, -apple-system, sans-serif;
      --font-mono: "JetBrains Mono", ui-monospace, "Cascadia Code", SFMono-Regular, Menlo, Consolas, monospace;
      color-scheme: dark;
    }

    html[data-theme="light"] {
      --bg: #fff8f3;
      --bg-elev: #f6ede6;
      --bg-panel: #ede2d8;
      --bg-code: #1b1815;
      --ink: #1f1b16;
      --ink-muted: #54493d;
      --ink-soft: #6e6154;
      --line: #d6c5b4;
      --line-strong: #b6a18c;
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
      --shadow: 0 18px 44px rgba(59, 30, 0, 0.12), 0 4px 12px rgba(59, 30, 0, 0.06);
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

    ::-webkit-scrollbar { width: 10px; height: 10px; }
    ::-webkit-scrollbar-track { background: var(--bg); }
    ::-webkit-scrollbar-thumb { background: var(--line-strong); border-radius: 999px; border: 2px solid var(--bg); }

    a { color: var(--primary); text-underline-offset: 3px; }
    code {
      font-family: var(--font-mono);
      font-size: 0.86em;
      background: var(--bg-panel);
      border: 1px solid var(--line);
      padding: 1px 6px;
      border-radius: 5px;
      overflow-wrap: anywhere;
    }

    .container {
      width: min(1160px, calc(100% - 40px));
      margin-inline: auto;
    }
    .hero > div { min-width: 0; }

    /* Topbar */
    .topbar {
      position: sticky;
      top: 0;
      z-index: 50;
      background: rgba(20, 19, 17, 0.9);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      border-bottom: 1px solid var(--line);
    }
    html[data-theme="light"] .topbar {
      background: rgba(255, 248, 243, 0.92);
    }
    .topbar-inner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      height: 64px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 10px;
      color: var(--ink);
      text-decoration: none;
      font-family: var(--font-display);
      font-weight: 800;
      font-size: 21px;
      letter-spacing: -0.025em;
      flex-shrink: 0;
    }
    .brand img { width: 28px; height: 28px; display: block; }
    .brand-ver {
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 600;
      color: var(--primary);
      background: var(--primary-soft);
      padding: 2px 9px;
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
      font-size: 14px;
      font-weight: 500;
      padding: 6px 12px;
      border-radius: 999px;
      transition: color 140ms ease, background-color 140ms ease;
    }
    @media (hover: hover) {
      .nav a:hover { color: var(--ink); background: var(--bg-panel); }
    }
    .top-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .mobile-nav {
      display: none;
      align-items: center;
      gap: 6px;
      padding: 6px 0 8px;
      border-top: 1px solid var(--line);
      overflow-x: auto;
      scrollbar-width: none;
    }
    .mobile-nav::-webkit-scrollbar { display: none; }
    .mobile-nav a {
      color: var(--ink-muted);
      text-decoration: none;
      font-size: 12.5px;
      font-weight: 500;
      padding: 4px 11px;
      border-radius: 999px;
      background: var(--bg-elev);
      border: 1px solid var(--line);
      white-space: nowrap;
      flex-shrink: 0;
    }
    .mobile-nav a:hover { color: var(--ink); background: var(--bg-panel); }
    .lang-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      height: 36px;
      padding: 0 11px;
      border-radius: 999px;
      border: 1px solid var(--line);
      background: transparent;
      color: var(--ink);
      font-family: var(--font-mono);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      transition: background-color 140ms ease;
    }
    @media (hover: hover) {
      .lang-btn:hover { background: var(--bg-panel); }
    }

    /* Buttons */
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 7px;
      min-height: 42px;
      padding: 0 20px;
      border-radius: 999px;
      border: 1px solid var(--line-strong);
      background: var(--bg-elev);
      color: var(--ink);
      font-family: inherit;
      font-size: 14px;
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
    .btn.sm { min-height: 36px; padding: 0 14px; font-size: 13px; }
    .icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 38px;
      height: 38px;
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
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.15fr);
      gap: 48px;
      align-items: center;
    }
    .hero-title {
      margin: 0 0 18px;
      font-family: var(--font-display);
      font-size: clamp(2.4rem, 4.8vw, 3.7rem);
      line-height: 1.05;
      letter-spacing: -0.03em;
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
      font-size: 13px;
      color: var(--ink-soft);
      font-variant-numeric: tabular-nums;
    }
    .hero-specs b { color: var(--ink); font-weight: 600; }

    /* Interactive Copi Workbench Preview */
    .workbench {
      background: #171513;
      color: #eee7df;
      border: 1px solid #474038;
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
      background: #201d19;
      border-bottom: 1px solid #3a342d;
    }
    .wb-brand {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-family: var(--font-display);
      font-weight: 700;
      font-size: 15px;
    }
    .wb-brand img { width: 18px; height: 18px; }
    .wb-mode {
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 600;
      padding: 2px 8px;
      border-radius: 999px;
      background: rgba(166, 212, 150, 0.16);
      color: #b7e2a8;
    }
    .wb-mask-btn {
      margin-left: auto;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      height: 28px;
      padding: 0 11px;
      border-radius: 999px;
      border: 1px solid #544b42;
      background: #2a2622;
      color: #ded3c7;
      font-family: inherit;
      font-size: 12px;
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
      background: #201d19;
      border-bottom: 1px solid #3a342d;
      overflow-x: auto;
      scrollbar-width: none;
    }
    .wb-tabs::-webkit-scrollbar { display: none; }
    .wb-tab {
      border: none;
      background: transparent;
      color: #b0a395;
      font-family: inherit;
      font-size: 12.5px;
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
      padding: 16px;
      min-height: 298px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .wb-row {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      background: #211e1b;
      border: 1px solid #3a332c;
      border-radius: 10px;
    }
    .wb-name { font-family: var(--font-mono); font-size: 12.5px; font-weight: 600; color: #f6efe7; }
    .wb-val {
      font-family: var(--font-mono);
      font-size: 12px;
      color: #c2b6a9;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      margin-top: 2px;
    }
    .wb-meta { font-size: 12px; color: #a5988a; white-space: nowrap; }
    .wb-tags { display: flex; gap: 5px; flex-wrap: wrap; margin-top: 6px; }
    .tag {
      font-family: var(--font-mono);
      font-size: 11px;
      font-weight: 600;
      padding: 2px 7px;
      border-radius: 6px;
      background: #2f2a25;
      color: #dbd0c4;
    }
    .tag.amber { background: rgba(255, 185, 110, 0.16); color: #ffb96e; }
    .tag.green { background: rgba(166, 212, 150, 0.16); color: #b7e2a8; }
    .tag.sky { background: rgba(148, 204, 248, 0.16); color: #a7d5fa; }
    .tag.rose { background: rgba(244, 114, 182, 0.16); color: #f797c8; }
    .wb-pre {
      margin: 0;
      padding: 12px 13px;
      border-radius: 10px;
      background: #0e0d0b;
      border: 1px solid #342e28;
      font-family: var(--font-mono);
      font-size: 12px;
      line-height: 1.55;
      color: #e4dbd1;
      overflow-x: auto;
      white-space: pre;
    }
    .wb-note { font-size: 12.5px; color: #b4a799; margin: 0; }`;
