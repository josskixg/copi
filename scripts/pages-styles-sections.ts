export const PAGES_CSS_SECTIONS = `    /* Sections */
    section { padding: 68px 0; border-top: 1px solid var(--line); }
    .sec-head { max-width: 68ch; margin-bottom: 34px; }
    .sec-title {
      margin: 0 0 10px;
      font-family: var(--font-display);
      font-size: clamp(1.75rem, 3.2vw, 2.35rem);
      line-height: 1.14;
      letter-spacing: -0.025em;
      font-weight: 800;
      text-wrap: balance;
    }
    .sec-desc { margin: 0; color: var(--ink-muted); font-size: 15.5px; }

    /* Runtime comparison table (inset padding avoids cramped-padding) */
    .table-wrap {
      overflow-x: auto;
      border: 1px solid var(--line);
      border-radius: 18px;
      background: var(--bg-elev);
      padding: 10px 14px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 14px;
      text-align: left;
    }
    th, td {
      padding: 13px 14px;
      border-bottom: 1px solid var(--line);
      vertical-align: top;
    }
    tr:last-child td { border-bottom: none; }
    th {
      font-size: 12.5px;
      font-weight: 700;
      color: var(--ink-muted);
      white-space: nowrap;
    }
    td b { color: var(--ink); }
    table code { white-space: nowrap; overflow-wrap: normal; word-break: normal; }
    .yes { color: var(--green); font-weight: 600; }
    .partial { color: var(--primary); font-weight: 600; }
    .no { color: var(--ink-soft); }

    /* Editorial deep-dive module rows */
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
      font-family: var(--font-display);
      font-size: 25px;
      font-weight: 700;
      letter-spacing: -0.02em;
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
      font-size: 14.5px;
      display: flex;
      flex-direction: column;
      gap: 8px;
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
      padding: 9px 14px;
      background: rgba(255, 255, 255, 0.04);
      border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      font-family: var(--font-mono);
      font-size: 12px;
      color: #c2b6a8;
    }
    .code-pane pre {
      margin: 0;
      padding: 14px 16px;
      font-family: var(--font-mono);
      font-size: 12.5px;
      line-height: 1.62;
      overflow-x: auto;
      white-space: pre;
    }
    .k { color: #ffb96e; }
    .s { color: #a6d496; }
    .c { color: #9c9184; }
    .p { color: #f472b6; }
    .b { color: #94ccf8; }

    /* Global quality strip */
    .global-strip {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 28px;
      padding: 30px 0 0;
      margin-top: 20px;
      border-top: 1px solid var(--line);
    }
    .global-item { min-width: 0; }
    .global-item h3 { margin: 0 0 6px; font-family: var(--font-display); font-size: 17px; font-weight: 700; }
    .global-item p { margin: 0; font-size: 14px; color: var(--ink-muted); }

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
    .gen-box h3 { margin: 0 0 6px; font-family: var(--font-display); font-size: 19px; font-weight: 700; }
    .gen-box p { margin: 0 0 14px; font-size: 14px; color: var(--ink-muted); }
    .pill-row { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 20px; }
    .metric-pill {
      font-family: var(--font-mono);
      font-size: 12.5px;
      font-weight: 500;
      font-variant-numeric: tabular-nums;
      color: var(--primary);
      background: var(--primary-soft);
      border: 1px solid var(--line);
      padding: 5px 12px;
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
      font-size: 12.5px;
      caret-color: var(--primary);
    }
    textarea { min-height: 98px; margin-top: 10px; resize: vertical; line-height: 1.5; }
    .btn-row { display: flex; gap: 8px; flex-wrap: wrap; margin-top: 12px; align-items: center; }

    /* Install guides */
    .install-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 28px;
    }
    .install-block {
      border-top: 2px solid var(--line-strong);
      padding-top: 18px;
      min-width: 0;
    }
    .install-block.highlight { border-top-color: var(--primary); }
    .install-block h3 { margin: 0 0 8px; font-family: var(--font-display); font-size: 19px; font-weight: 700; }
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
      padding: 8px 8px 8px 12px;
      margin-bottom: 8px;
      min-width: 0;
      max-width: 100%;
    }
    .url-bar span {
      font-family: var(--font-mono);
      font-size: 12px;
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
      font-size: 13.5px;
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
      .nav a { padding: 6px 9px; font-size: 13px; }
    }
    @media (max-width: 740px) {
      .nav { display: none; }
      .top-actions { margin-left: auto; }
      .topbar-inner { height: 58px; }
      .mobile-nav { display: flex; }
    }
    @media (max-width: 560px) {
      .container { width: calc(100% - 28px); }
      .topbar-inner { gap: 10px; }
      .top-actions .btn { min-height: 36px; padding: 0 12px; font-size: 12.5px; }
      section { padding: 50px 0; }
      .module-row { padding: 30px 0; }
    }`;
