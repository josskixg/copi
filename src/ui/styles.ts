export const COPI_STYLES = /* css */ `
:host {
  all: initial;
  font-family: "Google Sans", "Segoe UI", system-ui, -apple-system, sans-serif;
  font-size: 13px;
  line-height: 1.45;
  color-scheme: dark;
}

*, *::before, *::after {
  box-sizing: border-box;
}

/* Material 3 Warm Seed Palette (Caramel / Espresso) — Dark Mode */
.copi-root {
  --md-surface: #141311;
  --md-surface-dim: #100f0d;
  --md-surface-container-lowest: #0e0d0b;
  --md-surface-container-low: #1d1b18;
  --md-surface-container: #211f1c;
  --md-surface-container-high: #2b2824;
  --md-surface-container-highest: #36332e;

  --md-on-surface: #e8e1d9;
  --md-on-surface-variant: #d7cec2;
  --md-on-surface-muted: #a1978b;

  --md-outline: #948a7e;
  --md-outline-variant: #4a433b;

  --md-primary: #ffb96e;
  --md-on-primary: #4a2800;
  --md-primary-container: #683b00;
  --md-on-primary-container: #ffddba;

  --md-secondary-container: #55422d;
  --md-on-secondary-container: #fcddc0;

  --md-tertiary: #a6d496;
  --md-tertiary-container: #2f4628;
  --md-on-tertiary-container: #cbeec0;

  --md-info: #94ccf8;
  --md-info-container: #1f3c55;
  --md-on-info-container: #cee5ff;

  --md-error: #ffb4ab;
  --md-error-container: #5c1a17;
  --md-on-error-container: #ffdad6;

  --md-state-hover: rgba(255, 255, 255, 0.08);
  --md-state-pressed: rgba(255, 255, 255, 0.12);
  --md-ring: rgba(255, 255, 255, 0.09);

  --md-elevation-3:
    0 12px 32px rgba(0, 0, 0, 0.48),
    0 4px 12px rgba(0, 0, 0, 0.28),
    0 0 0 1px var(--md-ring);
  --md-elevation-2:
    0 6px 16px rgba(0, 0, 0, 0.36),
    0 2px 6px rgba(0, 0, 0, 0.24),
    0 0 0 1px var(--md-ring);

  --md-mono: ui-monospace, "Cascadia Code", SFMono-Regular, Menlo, Consolas, monospace;

  /* M3 Shape Scale */
  --shape-xs: 6px;
  --shape-sm: 10px;
  --shape-md: 12px;
  --shape-lg: 16px;
  --shape-xl: 24px;
  --shape-full: 9999px;

  color: var(--md-on-surface);
  font-family: "Google Sans", "Segoe UI", system-ui, -apple-system, sans-serif;
  font-size: 13px;
  -webkit-font-smoothing: antialiased;
}

/* Material 3 Warm Seed Palette — Light Mode */
.copi-root[data-theme="light"] {
  color-scheme: light;
  --md-surface: #fff8f3;
  --md-surface-dim: #e1d8d0;
  --md-surface-container-lowest: #ffffff;
  --md-surface-container-low: #faf2ec;
  --md-surface-container: #f4ece5;
  --md-surface-container-high: #eee6df;
  --md-surface-container-highest: #e8e0d9;

  --md-on-surface: #1f1b16;
  --md-on-surface-variant: #4f4539;
  --md-on-surface-muted: #6f6559;

  --md-outline: #807569;
  --md-outline-variant: #d3c4b5;

  --md-primary: #8b5000;
  --md-on-primary: #ffffff;
  --md-primary-container: #ffddba;
  --md-on-primary-container: #2c1600;

  --md-secondary-container: #f6dec5;
  --md-on-secondary-container: #261909;

  --md-tertiary: #2e6b27;
  --md-tertiary-container: #cfeec1;
  --md-on-tertiary-container: #0b2007;

  --md-info: #155c8d;
  --md-info-container: #d0e5fa;
  --md-on-info-container: #072036;

  --md-error: #ba1a1a;
  --md-error-container: #ffdad6;
  --md-on-error-container: #410002;

  --md-state-hover: rgba(0, 0, 0, 0.06);
  --md-state-pressed: rgba(0, 0, 0, 0.1);
  --md-ring: rgba(0, 0, 0, 0.08);

  --md-elevation-3:
    0 12px 32px rgba(0, 0, 0, 0.16),
    0 4px 10px rgba(0, 0, 0, 0.08),
    0 0 0 1px rgba(0, 0, 0, 0.08);
  --md-elevation-2:
    0 4px 14px rgba(0, 0, 0, 0.12),
    0 1px 3px rgba(0, 0, 0, 0.08),
    0 0 0 1px rgba(0, 0, 0, 0.06);
}

/* Browser surfaces: selection, caret, focus, scrollbars */
.copi-root ::selection {
  background: var(--md-primary-container);
  color: var(--md-on-primary-container);
}

.copi-root :focus-visible {
  outline: 2px solid var(--md-primary);
  outline-offset: 2px;
}

.copi-root ::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}
.copi-root ::-webkit-scrollbar-track {
  background: transparent;
}
.copi-root ::-webkit-scrollbar-thumb {
  background: var(--md-outline-variant);
  border-radius: var(--shape-full);
  border: 2px solid transparent;
  background-clip: padding-box;
}
@media (hover: hover) {
  .copi-root ::-webkit-scrollbar-thumb:hover {
    background: var(--md-outline);
    border: 2px solid transparent;
    background-clip: padding-box;
  }
}

/* M3 Extended / Standard FAB */
.copi-fab {
  position: fixed;
  z-index: 2147483646;
  width: 56px;
  height: 56px;
  border-radius: var(--shape-lg);
  border: 1px solid transparent;
  background: var(--md-primary-container);
  color: var(--md-on-primary-container);
  box-shadow: var(--md-elevation-2);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: grab;
  user-select: none;
  touch-action: none;
  -webkit-tap-highlight-color: transparent;
  transition: transform 140ms cubic-bezier(0.2, 0, 0, 1), box-shadow 140ms ease, background-color 140ms ease;
}
@media (hover: hover) {
  .copi-fab:hover {
    box-shadow: var(--md-elevation-3);
    filter: brightness(1.04);
  }
}
.copi-fab:active {
  cursor: grabbing;
  transform: scale(0.95);
}
.copi-fab-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: var(--shape-full);
  background: var(--md-primary);
  color: var(--md-on-primary);
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 0 0 2px var(--md-surface);
}

/* Main Panel Surface */
.copi-panel {
  position: fixed;
  z-index: 2147483647;
  display: flex;
  flex-direction: column;
  background: var(--md-surface);
  color: var(--md-on-surface);
  border: 1px solid transparent;
  border-radius: var(--shape-xl);
  box-shadow: var(--md-elevation-3);
  overflow: hidden;
  min-width: 320px;
  min-height: 280px;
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
  border-radius: 28px 28px 0 0;
}

.copi-panel.dock-right {
  top: 0 !important;
  right: 0 !important;
  bottom: 0 !important;
  left: auto !important;
  height: 100vh !important;
  border-radius: 24px 0 0 24px;
}

/* Sheet drag handle area (mobile / bottom dock — resizable vertically) */
.copi-sheet-handle-bar {
  display: none;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 22px;
  cursor: ns-resize;
  touch-action: none;
  user-select: none;
  flex-shrink: 0;
  background: var(--md-surface-container-low);
  -webkit-tap-highlight-color: transparent;
}
.copi-sheet-handle {
  width: 36px;
  height: 4px;
  border-radius: var(--shape-full);
  background: var(--md-outline);
  opacity: 0.7;
}
.copi-panel.dock-bottom .copi-sheet-handle-bar {
  display: flex;
}
.copi-mobile-size-btn {
  display: none;
}
.copi-panel.dock-bottom .copi-mobile-size-btn {
  display: inline-flex;
}

/* M3 Small Top App Bar */
.copi-header {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 52px;
  padding: 8px 12px 8px 16px;
  background: var(--md-surface-container-low);
  border-bottom: 1px solid var(--md-outline-variant);
  user-select: none;
  flex-shrink: 0;
}
.copi-header.draggable { cursor: move; }

.copi-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}
.copi-brand-title {
  color: var(--md-on-surface);
  font-size: 16px;
  font-weight: 600;
  letter-spacing: 0;
}
.copi-cap-pill {
  font-size: 11px;
  font-weight: 600;
  padding: 3px 10px;
  border-radius: var(--shape-full);
  background: var(--md-surface-container-highest);
  color: var(--md-on-surface-variant);
  white-space: nowrap;
}
.copi-cap-pill.god {
  background: var(--md-tertiary-container);
  color: var(--md-on-tertiary-container);
}

.copi-header-spacer { flex: 1; }

/* M3 Segmented Dock Control */
.copi-segmented {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--md-outline-variant);
  border-radius: var(--shape-full);
  overflow: hidden;
  flex-shrink: 0;
}
.copi-seg-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border: none;
  border-right: 1px solid var(--md-outline-variant);
  background: transparent;
  color: var(--md-on-surface-variant);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 120ms ease, color 120ms ease;
}
.copi-seg-btn:last-child { border-right: none; }
@media (hover: hover) {
  .copi-seg-btn:hover:not(.active) {
    background: var(--md-state-hover);
    color: var(--md-on-surface);
  }
}
.copi-seg-btn.active {
  background: var(--md-secondary-container);
  color: var(--md-on-secondary-container);
  font-weight: 600;
}

/* M3 Standard Icon / Text-Icon Button */
.copi-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 34px;
  min-width: 34px;
  padding: 0 8px;
  border-radius: var(--shape-full);
  border: 1px solid transparent;
  background: transparent;
  color: var(--md-on-surface-variant);
  cursor: pointer;
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 120ms ease, color 120ms ease;
}
@media (hover: hover) {
  .copi-icon-btn:hover {
    background: var(--md-state-hover);
    color: var(--md-on-surface);
  }
}
.copi-icon-btn:active { background: var(--md-state-pressed); }
.copi-icon-btn.active {
  background: var(--md-secondary-container);
  color: var(--md-on-secondary-container);
  padding: 0 12px;
}

/* M3 Navigation Pill Tabs */
.copi-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 12px;
  background: var(--md-surface-container-low);
  border-bottom: 1px solid var(--md-outline-variant);
  overflow-x: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
  flex-shrink: 0;
  -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 20px), transparent 100%);
  mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 20px), transparent 100%);
}
.copi-tabs::-webkit-scrollbar { display: none; }

.copi-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px;
  border-radius: var(--shape-full);
  border: 1px solid transparent;
  background: transparent;
  color: var(--md-on-surface-variant);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 120ms ease, color 120ms ease;
}
@media (hover: hover) {
  .copi-tab:hover:not(.active) {
    background: var(--md-state-hover);
    color: var(--md-on-surface);
  }
}
.copi-tab.active {
  background: var(--md-secondary-container);
  color: var(--md-on-secondary-container);
  font-weight: 600;
}
.copi-tab-count {
  font-size: 11px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 1px 6px;
  border-radius: var(--shape-full);
  background: var(--md-surface-container-highest);
  color: var(--md-on-surface-variant);
}
.copi-tab.active .copi-tab-count {
  background: var(--md-primary);
  color: var(--md-on-primary);
}

/* Body & Toolbar */
.copi-body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--md-surface);
}

.copi-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  background: var(--md-surface);
  border-bottom: 1px solid var(--md-outline-variant);
  flex-shrink: 0;
}

/* M3 Outlined Inputs (3:1 contrast outline) */
.copi-input, .copi-select, .copi-textarea {
  background: var(--md-surface-container-lowest);
  color: var(--md-on-surface);
  border: 1px solid var(--md-outline);
  border-radius: var(--shape-sm);
  padding: 7px 12px;
  font-size: 12.5px;
  font-family: inherit;
  caret-color: var(--md-primary);
  outline: none;
  transition: border-color 120ms ease, box-shadow 120ms ease;
}
.copi-input::placeholder, .copi-textarea::placeholder {
  color: var(--md-on-surface-muted);
}
.copi-input:focus, .copi-select:focus, .copi-textarea:focus {
  border-color: var(--md-primary);
  box-shadow: 0 0 0 1px var(--md-primary);
}
.copi-textarea {
  font-family: var(--md-mono);
  font-size: 12px;
  resize: vertical;
  width: 100%;
  min-height: 88px;
}
.copi-search {
  flex: 1;
  min-width: 150px;
  border-radius: var(--shape-full);
  padding-inline: 14px;
  background: var(--md-surface-container-high);
  border-color: transparent;
}
.copi-search:focus {
  background: var(--md-surface-container-lowest);
  border-color: var(--md-primary);
}

/* M3 Buttons (Filled / Tonal / Outlined / Error Tonal) */
.copi-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  height: 36px;
  padding: 0 16px;
  border-radius: var(--shape-full);
  border: 1px solid var(--md-outline-variant);
  background: transparent;
  color: var(--md-on-surface);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 120ms ease, filter 120ms ease, border-color 120ms ease;
}
.copi-btn:has(> svg:first-child:not(:last-child)) {
  padding-inline-start: 12px;
  padding-inline-end: 16px;
}
@media (hover: hover) {
  .copi-btn:hover:not(:disabled) {
    background: var(--md-state-hover);
    border-color: var(--md-outline);
  }
}
.copi-btn:active:not(:disabled) { filter: brightness(0.95); }
.copi-btn:disabled { opacity: 0.38; cursor: not-allowed; }

.copi-btn.primary {
  background: var(--md-primary);
  color: var(--md-on-primary);
  border-color: transparent;
  font-weight: 600;
}
@media (hover: hover) {
  .copi-btn.primary:hover:not(:disabled) {
    background: var(--md-primary);
    filter: brightness(1.06);
  }
}

.copi-btn.danger {
  background: var(--md-error-container);
  color: var(--md-on-error-container);
  border-color: transparent;
  font-weight: 600;
}
@media (hover: hover) {
  .copi-btn.danger:hover:not(:disabled) {
    background: var(--md-error-container);
    filter: brightness(1.08);
  }
}

.copi-btn.sm {
  height: 30px;
  padding: 0 12px;
  font-size: 11.5px;
}
.copi-btn.sm:has(> svg:first-child:not(:last-child)) {
  padding-inline-start: 9px;
  padding-inline-end: 12px;
}

/* M3 Assist / Status Chips */
.copi-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 20px;
  padding: 0 8px;
  border-radius: var(--shape-xs);
  font-size: 10.5px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
  white-space: nowrap;
}
.copi-badge.amber { background: var(--md-primary-container); color: var(--md-on-primary-container); }
.copi-badge.green { background: var(--md-tertiary-container); color: var(--md-on-tertiary-container); }
.copi-badge.red { background: var(--md-error-container); color: var(--md-on-error-container); }
.copi-badge.sky { background: var(--md-info-container); color: var(--md-on-info-container); }
.copi-badge.violet { background: var(--md-secondary-container); color: var(--md-on-secondary-container); }
.copi-badge.muted { background: var(--md-surface-container-highest); color: var(--md-on-surface-variant); }

/* Master–Detail Split View */
.copi-split {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(250px, 1.1fr) minmax(270px, 1fr);
  overflow: hidden;
}
.copi-list-pane {
  overflow-y: auto;
  overscroll-behavior: contain;
  border-right: 1px solid var(--md-outline-variant);
  padding: 8px;
  background: var(--md-surface);
}
.copi-detail-pane {
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 12px 14px;
  background: var(--md-surface-container-low);
}

/* List Rows — clean M3 list items */
.copi-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 12px;
  border-radius: var(--shape-md);
  border: 1px solid transparent;
  cursor: pointer;
  margin-bottom: 4px;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 110ms ease, border-color 110ms ease;
}
@media (hover: hover) {
  .copi-row:hover:not(.selected) {
    background: var(--md-state-hover);
  }
}
.copi-row.selected {
  background: var(--md-secondary-container);
  color: var(--md-on-secondary-container);
}
.copi-row.selected .copi-row-val {
  color: var(--md-on-secondary-container);
  opacity: 0.78;
}
.copi-row-top {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.copi-row-name {
  font-family: var(--md-mono);
  font-weight: 600;
  font-size: 12.5px;
  color: var(--md-on-surface);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.copi-row.selected .copi-row-name {
  color: var(--md-on-secondary-container);
}
.copi-row-val {
  font-family: var(--md-mono);
  font-size: 11.5px;
  color: var(--md-on-surface-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.copi-row-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  align-items: center;
  margin-top: 2px;
}

/* M3 Filled Surface Cards (concentric outer 16px, inner code 8px with 12px padding) */
.copi-card {
  background: var(--md-surface-container);
  border: 1px solid transparent;
  box-shadow: 0 0 0 1px var(--md-ring);
  border-radius: var(--shape-lg);
  padding: 12px;
  margin-bottom: 12px;
}
.copi-card-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--md-on-surface-variant);
  margin-bottom: 10px;
}
.copi-pre {
  margin: 0;
  padding: 10px 12px;
  border-radius: var(--shape-sm);
  background: var(--md-surface-container-lowest);
  border: 1px solid var(--md-outline-variant);
  font-family: var(--md-mono);
  font-size: 11.5px;
  line-height: 1.5;
  color: var(--md-on-surface);
  white-space: pre-wrap;
  word-break: break-all;
  max-height: 240px;
  overflow: auto;
  overscroll-behavior: contain;
}

.copi-kv-grid {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 6px 14px;
  font-size: 12px;
}
.copi-kv-key {
  color: var(--md-on-surface-muted);
  font-weight: 500;
}
.copi-kv-val {
  font-family: var(--md-mono);
  font-size: 11.5px;
  overflow-wrap: anywhere;
  word-break: normal;
  color: var(--md-on-surface);
}

/* Forms */
.copi-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.copi-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
}
.copi-field.full { grid-column: 1 / -1; }
.copi-label {
  font-size: 11.5px;
  font-weight: 500;
  color: var(--md-on-surface-variant);
}
.copi-checks {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  padding: 4px 0;
}
.copi-check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  cursor: pointer;
  color: var(--md-on-surface);
}
.copi-check input[type="checkbox"] {
  accent-color: var(--md-primary);
  width: 15px;
  height: 15px;
}

/* M3 Filter Chip Strip */
.copi-subtabs {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px;
  background: var(--md-surface-container-high);
  border-radius: var(--shape-full);
  max-width: 100%;
  overflow-x: auto;
  overscroll-behavior: contain;
  scrollbar-width: none;
  flex-wrap: nowrap;
}
.copi-subtabs::-webkit-scrollbar { display: none; }
.copi-subtab {
  border: 1px solid transparent;
  background: transparent;
  color: var(--md-on-surface-variant);
  padding: 4px 10px;
  border-radius: var(--shape-full);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 110ms ease, color 110ms ease;
}
@media (hover: hover) {
  .copi-subtab:hover:not(.active) {
    background: var(--md-state-hover);
    color: var(--md-on-surface);
  }
}
.copi-subtab.active {
  background: var(--md-surface-container-lowest);
  color: var(--md-primary);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.14);
}

/* Empty State & M3 Snackbar */
.copi-empty {
  padding: 32px 18px;
  text-align: center;
  color: var(--md-on-surface-muted);
  font-size: 12.5px;
}
.copi-toast {
  position: fixed;
  bottom: 20px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 2147483647;
  padding: 10px 18px;
  border-radius: var(--shape-sm);
  background: var(--md-on-surface);
  color: var(--md-surface);
  box-shadow: var(--md-elevation-2);
  font-size: 12.5px;
  font-weight: 500;
  pointer-events: none;
}

/* Watcher Diffs */
.copi-diff-del {
  background: var(--md-error-container);
  color: var(--md-on-error-container);
  padding: 6px 10px;
  border-radius: var(--shape-sm);
  font-family: var(--md-mono);
  font-size: 11.5px;
  word-break: break-all;
}
.copi-diff-add {
  background: var(--md-tertiary-container);
  color: var(--md-on-tertiary-container);
  padding: 6px 10px;
  border-radius: var(--shape-sm);
  font-family: var(--md-mono);
  font-size: 11.5px;
  word-break: break-all;
}

/* Notice banner (non-God Mode) — calm M3 tonal bar */
.copi-notice {
  padding: 6px 14px;
  font-size: 11.5px;
  line-height: 1.4;
  background: var(--md-surface-container-high);
  color: var(--md-on-surface-variant);
  border-bottom: 1px solid var(--md-outline-variant);
}

/* Console */
.copi-console-log {
  flex: 1;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 8px 12px;
  font-family: var(--md-mono);
  font-size: 11.5px;
  background: var(--md-surface-container-lowest);
}
.copi-console-line {
  padding: 6px 8px;
  border-bottom: 1px solid var(--md-outline-variant);
  white-space: pre-wrap;
  word-break: break-all;
}
.copi-console-line.warn {
  background: var(--md-primary-container);
  color: var(--md-on-primary-container);
  border-radius: var(--shape-xs);
  margin: 2px 0;
  border-bottom: none;
}
.copi-console-line.error {
  background: var(--md-error-container);
  color: var(--md-on-error-container);
  border-radius: var(--shape-xs);
  margin: 2px 0;
  border-bottom: none;
}
.copi-console-line.result {
  color: var(--md-primary);
}
.copi-console-input-bar {
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid var(--md-outline-variant);
  background: var(--md-surface-container-low);
}

/* Resize Handle */
.copi-resize-se {
  position: absolute;
  right: 4px;
  bottom: 4px;
  width: 16px;
  height: 16px;
  cursor: nwse-resize;
  opacity: 0.45;
  background: radial-gradient(circle at 100% 100%, var(--md-on-surface-muted) 2px, transparent 3px);
}
@media (hover: hover) {
  .copi-resize-se:hover { opacity: 0.85; }
}

/* Mobile Modal Bottom Sheet (M3 28px top radius — resizable via drag handle or expand button) */
@media (max-width: 720px) {
  .copi-panel:not(.mode-full) {
    left: 0 !important;
    right: 0 !important;
    bottom: 0 !important;
    top: auto !important;
    width: 100vw !important;
    height: var(--copi-sheet-h, 72vh) !important;
    max-height: 96vh !important;
    min-height: 220px !important;
    padding-bottom: env(safe-area-inset-bottom, 0px);
    border-radius: 28px 28px 0 0 !important;
    border-left: none;
    border-right: none;
    border-bottom: none;
  }
  @supports (height: 100dvh) {
    .copi-panel:not(.mode-full) {
      height: var(--copi-sheet-hd, 72dvh) !important;
      max-height: 96dvh !important;
    }
  }
  .copi-panel:not(.mode-full) .copi-sheet-handle-bar {
    display: flex;
  }
  .copi-panel:not(.mode-full) .copi-mobile-size-btn {
    display: inline-flex;
  }
  .copi-segmented {
    display: none;
  }
  .copi-header {
    padding: 4px 10px 6px 12px;
    min-height: 46px;
    gap: 4px;
    overflow-x: auto;
    scrollbar-width: none;
  }
  .copi-header::-webkit-scrollbar {
    display: none;
  }
  .copi-cap-pill {
    display: none;
  }
  .copi-split {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(120px, 42%) 1fr;
  }
  .copi-list-pane {
    border-right: none;
    border-bottom: 1px solid var(--md-outline-variant);
  }
  .copi-tab { height: 34px; padding: 0 11px; }
  .copi-btn { height: 36px; }
  .copi-form-grid { grid-template-columns: 1fr; }
}

/* Bulk Action Bar */
.copi-bulk-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--md-secondary-container);
  color: var(--md-on-secondary-container);
  border-bottom: 1px solid var(--md-outline-variant);
  flex-shrink: 0;
}

.copi-row-check {
  width: 15px;
  height: 15px;
  accent-color: var(--md-primary);
  cursor: pointer;
  flex-shrink: 0;
}

/* Storage / Header Quota Strip & Progress Bar */
.copi-quota-strip {
  padding: 8px 14px;
  background: var(--md-surface-container-low);
  border-bottom: 1px solid var(--md-outline-variant);
  flex-shrink: 0;
}
.copi-quota-row {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: var(--md-on-surface-variant);
  margin-bottom: 5px;
  font-variant-numeric: tabular-nums;
}
.copi-progress {
  width: 100%;
  height: 6px;
  border-radius: var(--shape-full);
  background: var(--md-surface-container-highest);
  overflow: hidden;
}
.copi-progress-fill {
  height: 100%;
  border-radius: var(--shape-full);
  background: var(--md-primary);
  transition: width 180ms ease;
}
.copi-progress-fill.warn {
  background: #e2a246;
}
.copi-progress-fill.error {
  background: var(--md-error);
}

/* Snackbar with Undo Action */
.copi-toast {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  pointer-events: auto;
}
.copi-toast-btn {
  border: none;
  background: transparent;
  color: var(--md-primary);
  font-family: inherit;
  font-size: 12.5px;
  font-weight: 700;
  cursor: pointer;
  padding: 2px 6px;
  border-radius: var(--shape-xs);
}
@media (hover: hover) {
  .copi-toast-btn:hover {
    background: rgba(255, 255, 255, 0.12);
  }
}

/* Command Palette Modal (Ctrl+K) */
.copi-cmd-overlay {
  position: fixed;
  inset: 0;
  z-index: 2147483647;
  background: rgba(0, 0, 0, 0.45);
  display: flex;
  align-items: flex-start;
  justify-content: center;
  padding-top: 10vh;
  padding-inline: 14px;
}
.copi-cmd-dialog {
  width: 100%;
  max-width: 540px;
  background: var(--md-surface-container-high);
  border: 1px solid var(--md-outline-variant);
  border-radius: var(--shape-xl);
  box-shadow: var(--md-elevation-3);
  overflow: hidden;
}
.copi-cmd-input {
  width: 100%;
  border: none;
  border-bottom: 1px solid var(--md-outline-variant);
  background: var(--md-surface-container-low);
  color: var(--md-on-surface);
  padding: 14px 18px;
  font-family: inherit;
  font-size: 14px;
  outline: none;
  caret-color: var(--md-primary);
}
.copi-cmd-list {
  max-height: 320px;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 6px;
}
.copi-cmd-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: none;
  border-radius: var(--shape-md);
  background: transparent;
  color: var(--md-on-surface);
  font-family: inherit;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}
.copi-cmd-item.active {
  background: var(--md-secondary-container);
  color: var(--md-on-secondary-container);
}
.copi-cmd-hint {
  margin-left: auto;
  font-size: 11px;
  font-family: var(--md-mono);
  color: var(--md-on-surface-muted);
}
`;
