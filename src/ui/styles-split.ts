export const COPI_STYLES_SPLIT = /* css */ `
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
.copi-input::placeholder, .copi-textarea::placeholder { color: var(--md-on-surface-muted); }
.copi-input:focus, .copi-select:focus, .copi-textarea:focus {
  border-color: var(--md-primary);
  box-shadow: 0 0 0 1px var(--md-primary);
}
.copi-select {
  appearance: none;
  background-color: var(--md-surface-container-high);
  border-color: var(--md-outline-variant);
  padding-right: 26px;
  cursor: pointer;
  background-image: linear-gradient(45deg, transparent 50%, var(--md-on-surface-muted) 50%), linear-gradient(135deg, var(--md-on-surface-muted) 50%, transparent 50%);
  background-position: calc(100% - 14px) 52%, calc(100% - 10px) 52%;
  background-size: 4px 4px, 4px 4px;
  background-repeat: no-repeat;
}
.copi-select option {
  background: var(--md-surface-container-high);
  color: var(--md-on-surface);
}
.copi-textarea {
  font-family: var(--md-mono);
  font-size: 12px;
  resize: vertical;
  width: 100%;
  min-height: 88px;
}
.copi-search {
  flex: 1 1 0;
  min-width: 0;
  width: 0;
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

/* Master-Detail Split View (resizable horizontally & vertically) */
.copi-split {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(190px, calc(100% - var(--copi-detail-w, 48%))) minmax(210px, var(--copi-detail-w, 48%));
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
  position: relative;
  overflow: hidden;
  padding: 0;
  background: var(--md-surface-container-low);
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.copi-detail-content {
  flex: 1;
  min-height: 0;
  padding: 12px 14px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.copi-detail-vsplit {
  position: absolute;
  left: -3px;
  top: 0;
  bottom: 0;
  width: 7px;
  z-index: 4;
  cursor: ew-resize;
  touch-action: none;
}
@media (hover: hover) {
  .copi-detail-vsplit:hover { background: rgba(255, 185, 110, 0.28); }
}
.copi-detail-bar {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 6px 10px;
  background: var(--md-surface-container);
  border-bottom: 1px solid var(--md-outline-variant);
  flex-shrink: 0;
  user-select: none;
  touch-action: none;
  cursor: ew-resize;
}
.copi-detail-grip {
  display: none;
  position: absolute;
  top: 3px;
  left: 50%;
  transform: translateX(-50%);
  width: 28px;
  height: 3px;
  border-radius: var(--shape-full);
  background: var(--md-outline);
  opacity: 0.65;
  pointer-events: none;
}
.copi-detail-bar-title {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 7px;
  border: none;
  background: transparent;
  color: var(--md-on-surface);
  font-family: var(--md-mono);
  font-size: 11.5px;
  font-weight: 600;
  text-align: left;
  cursor: pointer;
  padding: 2px 0;
  overflow: hidden;
}
.copi-detail-bar-title span:last-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.copi-detail-bar-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--md-primary);
  flex-shrink: 0;
}
.copi-detail-bar-actions {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}
.copi-split.detail-min .copi-detail-pane { padding: 0; overflow: hidden; }
.copi-split.detail-min .copi-detail-content { display: none; }
.copi-row-copy,
.copi-row-pin {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: var(--shape-xs);
  border: 1px solid transparent;
  background: transparent;
  color: var(--md-on-surface-muted);
  cursor: pointer;
  flex-shrink: 0;
  -webkit-tap-highlight-color: transparent;
}
.copi-row-pin.pinned { color: var(--md-primary); }
@media (hover: hover) {
  .copi-row-copy:hover,
  .copi-row-pin:hover {
    background: var(--md-state-hover);
    color: var(--md-on-surface);
    border-color: var(--md-outline-variant);
  }
  .copi-row-pin.pinned:hover { color: var(--md-primary); }
}
.copi-row.selected .copi-row-copy { color: var(--md-on-secondary-container); }
.copi-row.selected .copi-row-pin.pinned { color: var(--md-primary); }
.copi-toolbar-actions {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
  align-items: center;
  width: 100%;
}
.copi-toolbar-row {
  display: flex;
  gap: 6px;
  align-items: center;
  width: 100%;
  min-width: 0;
  flex-wrap: nowrap;
}
.copi-toolbar-row > :not(.copi-search) {
  flex-shrink: 0;
}
.copi-toolbar-btns {
  display: flex;
  gap: 5px;
  align-items: center;
  flex-wrap: wrap;
  width: 100%;
}
.copi-toolbar-filters {
  display: flex;
  gap: 8px;
  align-items: center;
  width: 100%;
  min-width: 0;
  flex-wrap: wrap;
}
.copi-quota-inline {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: var(--md-on-surface-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.copi-quota-inline .copi-progress {
  width: 48px;
  height: 4px;
  margin: 0;
}
/* Collapsed & Full detail pane modes on ALL widths */
.copi-split.detail-min { grid-template-columns: 1fr; grid-template-rows: 1fr auto; }
.copi-split.detail-min .copi-list-pane { border-right: none; border-bottom: 1px solid var(--md-outline-variant); }
.copi-split.detail-min .copi-detail-bar {
  display: flex;
  width: 100%;
  min-height: 38px;
  padding: 8px 10px 6px;
  border-bottom: none;
  cursor: ns-resize;
}
.copi-split.detail-min .copi-detail-grip { display: block; }
.copi-split.detail-full { grid-template-columns: 1fr; grid-template-rows: minmax(0, 1fr); }
.copi-split.detail-full .copi-list-pane { display: none; }
@container copi-panel (max-width: 720px) {
  .copi-cap-pill, .copi-header-ctrlk, .copi-segmented { display: none; }
  .copi-header { padding: 5px 8px 5px 10px; min-height: 44px; gap: 3px; }
  .copi-brand { gap: 6px; }
  .copi-brand-title { font-size: 14.5px; }
  .copi-icon-btn { min-width: 28px; height: 28px; padding: 0 5px; font-size: 11px; }
  .copi-icon-btn.active { padding: 0 8px; }
  .copi-tabs { padding: 5px 8px; gap: 3px; }
  .copi-tab { height: 30px; padding: 0 9px; font-size: 11.5px; gap: 4px; }
  .copi-tab-count { font-size: 10px; padding: 0 5px; }
  .copi-toolbar { padding: 7px 10px; gap: 6px; }
  .copi-toolbar-actions { width: 100%; margin-left: 0; }
  .copi-subtab { flex-shrink: 0; padding: 4px 9px; font-size: 11px; }
  .copi-btn.sm { height: 28px; padding: 0 9px; font-size: 11px; }
  .copi-btn.sm:has(> svg:first-child:not(:last-child)) { padding-inline-start: 7px; padding-inline-end: 9px; }
  .copi-detail-vsplit { display: none; }
  .copi-split {
    grid-template-columns: 1fr;
    grid-template-rows: minmax(90px, calc(100% - var(--copi-detail-h, 54%))) minmax(96px, var(--copi-detail-h, 54%));
  }
  .copi-split.detail-min { grid-template-rows: 1fr auto; }
  .copi-split.detail-full { grid-template-rows: minmax(0, 1fr); }
  .copi-split.detail-full .copi-list-pane { display: none; }
  .copi-split .copi-detail-bar { display: flex; padding: 8px 10px 6px; cursor: ns-resize; }
  .copi-split .copi-detail-grip { display: block; }
  .copi-split .copi-detail-pane { padding: 0; overflow: hidden; }
  .copi-split .copi-detail-content { padding: 10px 12px; }
  .copi-list-pane { border-right: none; border-bottom: 1px solid var(--md-outline-variant); }
  .copi-form-grid { grid-template-columns: 1fr; }
}

/* List Rows - clean M3 list items */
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
  .copi-row:hover:not(.selected) { background: var(--md-state-hover); }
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
.copi-row.selected .copi-row-name { color: var(--md-on-secondary-container); }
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
`;
