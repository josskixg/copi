export const COPI_STYLES_MENU = /* css */ `
/* Custom M3 Select, Split Copy Button & Action Menu */
.copi-m3-select {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  height: 34px;
  padding: 0 10px 0 12px;
  border-radius: var(--shape-sm);
  border: 1px solid var(--md-outline-variant);
  background: var(--md-surface-container-high);
  color: var(--md-on-surface);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  max-width: 100%;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;
}
.copi-m3-select.pill { border-radius: var(--shape-full); }
.copi-m3-select.sm { height: 30px; padding: 0 8px 0 11px; font-size: 11.5px; }
.copi-m3-select.open {
  border-color: var(--md-primary);
  background: var(--md-surface-container-highest);
}
.copi-m3-select-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.copi-m3-chevron {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  color: var(--md-on-surface-muted);
  transition: transform 150ms cubic-bezier(0.2, 0, 0, 1);
}
.copi-m3-select.open .copi-m3-chevron,
.copi-split-trigger.open .copi-m3-chevron,
.copi-btn.open .copi-m3-chevron {
  transform: rotate(180deg);
  color: var(--md-primary);
}
@media (hover: hover) {
  .copi-m3-select:hover:not(:disabled) {
    background: var(--md-surface-container-highest);
    border-color: var(--md-outline);
  }
}

/* M3 Connected Split Button: [Copy All | Format v] */
.copi-split-btn {
  display: inline-flex;
  align-items: stretch;
  height: 30px;
  border-radius: var(--shape-full);
  border: 1px solid var(--md-outline-variant);
  background: var(--md-surface-container);
  overflow: hidden;
  flex-shrink: 0;
}
.copi-split-btn.open { border-color: var(--md-primary); }
.copi-split-main,
.copi-split-trigger {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  border: none;
  background: transparent;
  color: var(--md-on-surface);
  font-family: inherit;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 110ms ease, color 110ms ease;
}
.copi-split-main {
  padding: 0 9px 0 10px;
}
.copi-split-trigger {
  padding: 0 8px 0 8px;
  border-left: 1px solid var(--md-outline-variant);
  color: var(--md-primary);
  font-weight: 600;
  gap: 3px;
}
.copi-split-trigger.open {
  background: var(--md-secondary-container);
  color: var(--md-on-secondary-container);
}
.copi-split-main:disabled,
.copi-split-trigger:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
@media (hover: hover) {
  .copi-split-main:hover:not(:disabled),
  .copi-split-trigger:hover:not(:disabled):not(.open) {
    background: var(--md-state-hover);
  }
}

/* Floating M3 Menu Surface (concentric outer 16px, padding 6px, item 10px) */
.copi-m3-popover {
  position: fixed;
  z-index: 2147483647;
  min-width: 168px;
  max-width: min(296px, calc(100vw - 16px));
  max-height: min(320px, 60vh);
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 6px;
  border-radius: var(--shape-lg);
  border: 1px solid transparent;
  background: var(--md-surface-container-high);
  color: var(--md-on-surface);
  box-shadow: var(--md-elevation-3);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.copi-m3-option {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  padding: 6px 10px;
  border: none;
  border-radius: var(--shape-sm);
  background: transparent;
  color: var(--md-on-surface);
  font-family: inherit;
  font-size: 12px;
  font-weight: 500;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background-color 100ms ease, color 100ms ease;
}
.copi-m3-option.selected {
  background: var(--md-secondary-container);
  color: var(--md-on-secondary-container);
  font-weight: 600;
}
.copi-m3-option.danger {
  color: var(--md-error);
}
.copi-m3-option:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
@media (hover: hover) {
  .copi-m3-option:hover:not(:disabled):not(.selected) {
    background: var(--md-state-hover);
  }
  .copi-m3-option.danger:hover:not(:disabled) {
    background: var(--md-error-container);
    color: var(--md-on-error-container);
  }
}
.copi-m3-option-check {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 14px;
  flex-shrink: 0;
  color: var(--md-primary);
}
.copi-m3-option-label {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.copi-m3-option-hint {
  font-family: var(--md-mono);
  font-size: 10.5px;
  color: var(--md-on-surface-muted);
  flex-shrink: 0;
}
.copi-m3-option.selected .copi-m3-option-hint {
  color: var(--md-on-secondary-container);
  opacity: 0.78;
}
@container copi-panel (max-width: 720px) {
  .copi-split-btn { height: 28px; }
  .copi-split-main { padding: 0 7px 0 8px; font-size: 11px; }
  .copi-split-trigger { padding: 0 6px 0 7px; font-size: 11px; }
  .copi-m3-select.sm { height: 28px; padding: 0 6px 0 9px; font-size: 11px; }
}
`;
