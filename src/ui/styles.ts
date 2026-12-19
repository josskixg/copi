import { COPI_STYLES_MENU } from './styles-menu';
import { COPI_STYLES_SHELL } from './styles-shell';
import { COPI_STYLES_SPLIT } from './styles-split';

const COPI_STYLES_WIDGETS = /* css */ `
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
.copi-kv-key { color: var(--md-on-surface-muted); font-weight: 500; }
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
.copi-label { font-size: 11.5px; font-weight: 500; color: var(--md-on-surface-variant); }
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
.copi-check input[type="checkbox"] { accent-color: var(--md-primary); width: 15px; height: 15px; }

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
  flex-shrink: 0;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 110ms ease, color 110ms ease;
}
@media (hover: hover) {
  .copi-subtab:hover:not(.active) { background: var(--md-state-hover); color: var(--md-on-surface); }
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

/* Notice banner (non-God Mode) - calm M3 tonal bar */
.copi-notice {
  padding: 6px 14px;
  font-size: 11.5px;
  line-height: 1.4;
  background: var(--md-surface-container-high);
  color: var(--md-on-surface-variant);
  border-bottom: 1px solid var(--md-outline-variant);
}
.copi-notice-dismissible {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 6px 8px 6px 14px;
}
.copi-notice-body {
  flex: 1;
  min-width: 0;
}
.copi-notice-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  border: none;
  border-radius: var(--shape-full);
  background: transparent;
  color: var(--md-on-surface-muted);
  cursor: pointer;
  flex-shrink: 0;
  -webkit-tap-highlight-color: transparent;
}
@media (hover: hover) {
  .copi-notice-close:hover {
    background: var(--md-state-hover);
    color: var(--md-on-surface);
  }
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
.copi-console-line.result { color: var(--md-primary); }
.copi-console-input-bar {
  display: flex;
  gap: 8px;
  padding: 10px 12px;
  border-top: 1px solid var(--md-outline-variant);
  background: var(--md-surface-container-low);
}

/* Resize Handles (Float multi-edge/corner + Right-Dock left border) */
.copi-resize-se,
.copi-resize-sw {
  position: absolute;
  bottom: 2px;
  width: 18px;
  height: 18px;
  z-index: 6;
  touch-action: none;
  opacity: 0.55;
}
.copi-resize-se {
  right: 2px;
  cursor: nwse-resize;
  background: radial-gradient(circle at 75% 75%, var(--md-on-surface-muted) 2.2px, transparent 3px);
}
.copi-resize-sw {
  left: 2px;
  cursor: nesw-resize;
  background: radial-gradient(circle at 25% 75%, var(--md-on-surface-muted) 2.2px, transparent 3px);
}
.copi-resize-e,
.copi-resize-w {
  position: absolute;
  top: 18px;
  bottom: 18px;
  width: 7px;
  z-index: 5;
  cursor: ew-resize;
  touch-action: none;
}
.copi-resize-e { right: 0; }
.copi-resize-w { left: 0; }
.copi-resize-s {
  position: absolute;
  left: 18px;
  right: 18px;
  bottom: 0;
  height: 7px;
  z-index: 5;
  cursor: ns-resize;
  touch-action: none;
}
.copi-dock-right-resizer {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 8px;
  z-index: 6;
  cursor: ew-resize;
  touch-action: none;
}
@media (hover: hover) {
  .copi-resize-se:hover,
  .copi-resize-sw:hover { opacity: 0.95; }
  .copi-dock-right-resizer:hover { background: rgba(255, 185, 110, 0.25); }
}

/* Mobile Modal Bottom Sheet (M3 28px top radius - resizable via drag handle or expand button) */
@media (max-width: 720px) {
  .copi-resize-se, .copi-resize-sw, .copi-resize-e,
  .copi-resize-w, .copi-resize-s, .copi-dock-right-resizer { display: none; }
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
  .copi-panel:not(.mode-full) .copi-sheet-handle-bar { display: flex; }
  .copi-panel:not(.mode-full) .copi-mobile-size-btn { display: inline-flex; }
  .copi-header { overflow-x: auto; scrollbar-width: none; }
  .copi-header::-webkit-scrollbar { display: none; }
  .copi-btn { height: 34px; }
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
.copi-progress-fill.warn { background: #e2a246; }
.copi-progress-fill.error { background: var(--md-error); }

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
  .copi-toast-btn:hover { background: rgba(255, 255, 255, 0.12); }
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

export const COPI_STYLES = `${COPI_STYLES_SHELL}\n${COPI_STYLES_SPLIT}\n${COPI_STYLES_MENU}\n${COPI_STYLES_WIDGETS}`;
