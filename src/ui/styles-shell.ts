export const COPI_STYLES_SHELL = /* css */ `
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

/* Material 3 Warm Seed Palette (Caramel / Espresso) - Dark Mode */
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

/* Material 3 Warm Seed Palette - Light Mode */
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
.copi-fab-wrap {
  position: fixed;
  z-index: 2147483646;
  width: 56px;
  height: 56px;
}
.copi-fab {
  position: relative;
  width: 100%;
  height: 100%;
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
.copi-fab-close {
  position: absolute;
  top: -7px;
  left: -7px;
  z-index: 1;
  width: 22px;
  height: 22px;
  padding: 0;
  border-radius: var(--shape-full);
  border: 1px solid var(--md-outline-variant);
  background: var(--md-surface-container-highest);
  color: var(--md-on-surface);
  box-shadow: var(--md-elevation-1);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  touch-action: manipulation;
  -webkit-tap-highlight-color: transparent;
}
@media (hover: hover) {
  .copi-fab-close:hover {
    background: var(--md-error-container);
    color: var(--md-on-error-container);
  }
}
.copi-fab-badge {
  position: absolute;
  top: -4px;
  right: -4px;
  pointer-events: none;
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
  container-type: inline-size;
  container-name: copi-panel;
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

/* Sheet drag handle area (mobile / bottom dock, resizable vertically) */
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
  -webkit-mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 10px), transparent 100%);
  mask-image: linear-gradient(to right, #000 0, #000 calc(100% - 10px), transparent 100%);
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
`;
