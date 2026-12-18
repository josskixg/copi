export const COPI_STYLES = /* css */ `
:host {
  all: initial;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
  font-size: 13px;
  line-height: 1.45;
  color-scheme: dark;
}

*, *::before, *::after {
  box-sizing: border-box;
}

.copi-root {
  --bg-0: #0c0d11;
  --bg-1: #12141b;
  --bg-2: #181b24;
  --bg-3: #202431;
  --border: rgba(255, 255, 255, 0.08);
  --border-strong: rgba(255, 255, 255, 0.16);
  --text-0: #f3f4f8;
  --text-1: #b8bfd0;
  --text-2: #7b849b;
  --accent: #f5a65b;
  --accent-soft: rgba(245, 166, 91, 0.14);
  --accent-2: #f472b6;
  --accent-grad: linear-gradient(135deg, #f5a65b 0%, #f472b6 100%);
  --green: #34d399;
  --green-soft: rgba(52, 211, 153, 0.14);
  --amber: #fbbf24;
  --amber-soft: rgba(251, 191, 36, 0.14);
  --red: #fb7185;
  --red-soft: rgba(251, 113, 133, 0.15);
  --sky: #38bdf8;
  --sky-soft: rgba(56, 189, 248, 0.14);
  --violet: #a78bfa;
  --violet-soft: rgba(167, 139, 250, 0.15);
  --shadow: 0 20px 60px rgba(0, 0, 0, 0.65), 0 0 0 1px rgba(255, 255, 255, 0.08);
  --mono: ui-monospace, "JetBrains Mono", "Fira Code", SFMono-Regular, Menlo, Consolas, monospace;
  --radius: 12px;
  --radius-sm: 8px;
  color: var(--text-0);
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, Roboto, sans-serif;
  font-size: 13px;
}

.copi-root[data-theme="light"] {
  color-scheme: light;
  --bg-0: #faf8f5;
  --bg-1: #ffffff;
  --bg-2: #f3efe9;
  --bg-3: #e8e1d7;
  --border: rgba(27, 24, 23, 0.1);
  --border-strong: rgba(27, 24, 23, 0.2);
  --text-0: #1b1817;
  --text-1: #4d4540;
  --text-2: #7e736c;
  --accent: #c96a1c;
  --accent-soft: rgba(201, 106, 28, 0.12);
  --accent-2: #db2777;
  --accent-grad: linear-gradient(135deg, #d97706 0%, #db2777 100%);
  --green: #059669;
  --green-soft: rgba(5, 150, 105, 0.12);
  --amber: #b45309;
  --amber-soft: rgba(180, 83, 9, 0.12);
  --red: #e11d48;
  --red-soft: rgba(225, 29, 72, 0.12);
  --sky: #0284c7;
  --sky-soft: rgba(2, 132, 199, 0.12);
  --violet: #7c3aed;
  --violet-soft: rgba(124, 58, 237, 0.12);
  --shadow: 0 20px 55px rgba(27, 24, 23, 0.2), 0 0 0 1px rgba(27, 24, 23, 0.1);
}

/* Floating Action Bubble (FAB) */
.copi-fab {
  position: fixed;
  z-index: 2147483646;
  width: 48px;
  height: 48px;
  border-radius: 16px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  background: var(--bg-1);
  color: var(--accent);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(245, 166, 91, 0.28);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  user-select: none;
  touch-action: none;
  transition: transform 0.16s ease, box-shadow 0.16s ease;
}
.copi-fab:hover {
  transform: scale(1.06);
  box-shadow: 0 12px 32px rgba(245, 166, 91, 0.28), 0 0 0 1px rgba(245, 166, 91, 0.55);
}
.copi-fab:active { cursor: grabbing; transform: scale(0.96); }
.copi-fab-badge {
  position: absolute;
  top: -5px;
  right: -5px;
  min-width: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 99px;
  background: var(--accent-grad);
  color: #111;
  font-size: 10px;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}

/* Main Panel Shell */
.copi-panel {
  position: fixed;
  z-index: 2147483647;
  display: flex;
  flex-direction: column;
  background: var(--bg-0);
  color: var(--text-0);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius);
  box-shadow: var(--shadow);
  overflow: hidden;
  min-width: 320px;
  min-height: 260px;
}

.copi-panel.mode-full {
  position: fixed;
  inset: 0;
  width: 100vw !important;
  height: 100vh !important;
  border-radius: 0;
  border: none;
  box-shadow: none;
}

.copi-panel.dock-bottom {
  left: 0 !important;
  right: 0 !important;
  bottom: 0 !important;
  top: auto !important;
  width: 100vw !important;
  border-radius: 14px 14px 0 0;
  border-left: none;
  border-right: none;
  border-bottom: none;
}

.copi-panel.dock-right {
  top: 0 !important;
  right: 0 !important;
  bottom: 0 !important;
  left: auto !important;
  height: 100vh !important;
  border-radius: 14px 0 0 14px;
  border-top: none;
  border-right: none;
  border-bottom: none;
}

/* Header */
.copi-header {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--bg-1);
  border-bottom: 1px solid var(--border);
  user-select: none;
  flex-shrink: 0;
}
.copi-header.draggable { cursor: move; }

.copi-brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  letter-spacing: -0.01em;
  flex-shrink: 0;
}
.copi-brand-title {
  color: var(--accent);
  font-size: 14px;
  font-weight: 800;
}
.copi-cap-pill {
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 99px;
  background: var(--accent-soft);
  color: var(--accent);
  border: 1px solid rgba(245, 166, 91, 0.25);
  white-space: nowrap;
}
.copi-cap-pill.god {
  background: var(--green-soft);
  color: var(--green);
  border-color: rgba(52, 211, 153, 0.3);
}

.copi-header-spacer { flex: 1; }

.copi-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 28px;
  min-width: 28px;
  padding: 0 7px;
  border-radius: 7px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-1);
  cursor: pointer;
  font-size: 12px;
  font-weight: 600;
  transition: background 0.12s, color 0.12s, border-color 0.12s;
}
.copi-icon-btn:hover {
  background: var(--bg-2);
  color: var(--text-0);
  border-color: var(--border);
}
.copi-icon-btn.active {
  background: var(--accent-soft);
  color: var(--accent);
  border-color: rgba(245, 166, 91, 0.3);
}

/* Tab Bar */
.copi-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  background: var(--bg-1);
  border-bottom: 1px solid var(--border);
  overflow-x: auto;
  scrollbar-width: none;
  flex-shrink: 0;
}
.copi-tabs::-webkit-scrollbar { display: none; }

.copi-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 10px;
  border-radius: 8px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-2);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.12s;
}
.copi-tab:hover {
  color: var(--text-0);
  background: var(--bg-2);
}
.copi-tab.active {
  color: var(--text-0);
  background: var(--bg-2);
  border-color: rgba(245, 166, 91, 0.35);
  box-shadow: inset 0 -2px 0 var(--accent);
}
.copi-tab-count {
  font-size: 10px;
  font-family: var(--mono);
  padding: 1px 5px;
  border-radius: 99px;
  background: var(--bg-3);
  color: var(--text-1);
}
.copi-tab.active .copi-tab-count {
  background: var(--accent-soft);
  color: var(--accent);
}

/* Body & Split Pane */
.copi-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.copi-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  background: var(--bg-0);
  border-bottom: 1px solid var(--border);
  flex-shrink: 0;
}

.copi-input, .copi-select, .copi-textarea {
  background: var(--bg-2);
  color: var(--text-0);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 6px 9px;
  font-size: 12px;
  font-family: inherit;
  outline: none;
  transition: border-color 0.12s;
}
.copi-input:focus, .copi-select:focus, .copi-textarea:focus {
  border-color: var(--accent);
}
.copi-textarea {
  font-family: var(--mono);
  font-size: 11.5px;
  resize: vertical;
  width: 100%;
  min-height: 84px;
}
.copi-search {
  flex: 1;
  min-width: 140px;
}

/* Buttons */
.copi-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  padding: 6px 10px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--bg-2);
  color: var(--text-0);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.12s;
}
.copi-btn:hover { background: var(--bg-3); border-color: var(--border-strong); }
.copi-btn:disabled { opacity: 0.45; cursor: not-allowed; }
.copi-btn.primary {
  background: var(--accent-grad);
  color: #111;
  border-color: transparent;
  font-weight: 700;
}
.copi-btn.primary:hover { filter: brightness(1.06); }
.copi-btn.danger {
  background: var(--red-soft);
  color: var(--red);
  border-color: rgba(251, 113, 133, 0.3);
}
.copi-btn.danger:hover { background: rgba(251, 113, 133, 0.24); }
.copi-btn.sm { padding: 4px 8px; font-size: 11px; border-radius: 6px; }

/* Badges */
.copi-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 5px;
  font-size: 10px;
  font-weight: 700;
  font-family: var(--mono);
  letter-spacing: 0.01em;
  white-space: nowrap;
}
.copi-badge.amber { background: var(--amber-soft); color: var(--amber); }
.copi-badge.green { background: var(--green-soft); color: var(--green); }
.copi-badge.red { background: var(--red-soft); color: var(--red); }
.copi-badge.sky { background: var(--sky-soft); color: var(--sky); }
.copi-badge.violet { background: var(--violet-soft); color: var(--violet); }
.copi-badge.muted { background: var(--bg-3); color: var(--text-2); }

/* Split View */
.copi-split {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(250px, 1.15fr) minmax(260px, 1fr);
  overflow: hidden;
}
.copi-list-pane {
  overflow-y: auto;
  border-right: 1px solid var(--border);
  padding: 6px;
}
.copi-detail-pane {
  overflow-y: auto;
  padding: 10px 12px;
  background: var(--bg-1);
}

/* Rows / Cards */
.copi-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  border: 1px solid transparent;
  cursor: pointer;
  margin-bottom: 4px;
  transition: background 0.1s, border-color 0.1s;
}
.copi-row:hover { background: var(--bg-2); }
.copi-row.selected {
  background: var(--bg-2);
  border-color: rgba(245, 166, 91, 0.45);
}
.copi-row-top {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.copi-row-name {
  font-family: var(--mono);
  font-weight: 700;
  font-size: 12px;
  color: var(--text-0);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.copi-row-val {
  font-family: var(--mono);
  font-size: 11px;
  color: var(--text-2);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.copi-row-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  align-items: center;
}

/* Cards & Code Blocks */
.copi-card {
  background: var(--bg-2);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 10px;
  margin-bottom: 10px;
}
.copi-card-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  color: var(--text-2);
  margin-bottom: 8px;
}
.copi-pre {
  margin: 0;
  padding: 8px 10px;
  border-radius: 7px;
  background: var(--bg-0);
  border: 1px solid var(--border);
  font-family: var(--mono);
  font-size: 11.5px;
  color: var(--text-0);
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 240px;
  overflow: auto;
}

.copi-kv-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 4px 12px;
  font-size: 11.5px;
}
.copi-kv-key { color: var(--text-2); font-weight: 600; }
.copi-kv-val { font-family: var(--mono); word-break: break-all; }

/* Forms */
.copi-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.copi-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.copi-field.full { grid-column: 1 / -1; }
.copi-label {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-2);
}
.copi-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  padding: 4px 0;
}
.copi-check {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  cursor: pointer;
}

/* Sub-tabs */
.copi-subtabs {
  display: flex;
  gap: 4px;
  padding: 4px;
  background: var(--bg-2);
  border-radius: var(--radius-sm);
}
.copi-subtab {
  border: none;
  background: transparent;
  color: var(--text-2);
  padding: 4px 9px;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}
.copi-subtab.active {
  background: var(--bg-0);
  color: var(--accent);
}

/* Empty & Toast */
.copi-empty {
  padding: 28px 16px;
  text-align: center;
  color: var(--text-2);
  font-size: 12.5px;
}
.copi-toast {
  position: fixed;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2147483647;
  padding: 8px 14px;
  border-radius: 99px;
  background: var(--bg-3);
  color: var(--text-0);
  border: 1px solid var(--accent);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.5);
  font-size: 12px;
  font-weight: 600;
  pointer-events: none;
}

/* Diff styling */
.copi-diff-del {
  background: var(--red-soft);
  color: var(--red);
  padding: 3px 6px;
  border-radius: 5px;
  font-family: var(--mono);
  font-size: 11px;
  word-break: break-all;
}
.copi-diff-add {
  background: var(--green-soft);
  color: var(--green);
  padding: 3px 6px;
  border-radius: 5px;
  font-family: var(--mono);
  font-size: 11px;
  word-break: break-all;
}

/* Console */
.copi-console-log {
  flex: 1;
  overflow-y: auto;
  padding: 8px 10px;
  font-family: var(--mono);
  font-size: 11.5px;
}
.copi-console-line {
  padding: 4px 6px;
  border-bottom: 1px solid var(--border);
  white-space: pre-wrap;
  word-break: break-all;
}
.copi-console-line.warn { color: var(--amber); background: var(--amber-soft); }
.copi-console-line.error { color: var(--red); background: var(--red-soft); }
.copi-console-line.result { color: var(--accent); }
.copi-console-input-bar {
  display: flex;
  gap: 6px;
  padding: 8px 10px;
  border-top: 1px solid var(--border);
  background: var(--bg-1);
}

/* Resize handle */
.copi-resize-se {
  position: absolute;
  right: 2px;
  bottom: 2px;
  width: 14px;
  height: 14px;
  cursor: nwse-resize;
  opacity: 0.45;
  background: radial-gradient(circle at 100% 100%, var(--accent) 2px, transparent 3px);
}

/* Mobile Bottom Sheet (Via Browser & Android) */
@media (max-width: 720px) {
  .copi-panel:not(.mode-full) {
    left: 0 !important;
    right: 0 !important;
    bottom: 0 !important;
    top: auto !important;
    width: 100vw !important;
    height: 82vh !important;
    border-radius: 16px 16px 0 0 !important;
    border-left: none;
    border-right: none;
    border-bottom: none;
  }
  .copi-split {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(150px, 46%) 1fr;
  }
  .copi-list-pane {
    border-right: none;
    border-bottom: 1px solid var(--border);
  }
  .copi-tab { padding: 8px 11px; font-size: 12.5px; }
  .copi-btn { padding: 7px 11px; }
  .copi-form-grid { grid-template-columns: 1fr; }
}
`;
