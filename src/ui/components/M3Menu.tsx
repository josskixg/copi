import type { JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { CheckIcon, ChevronDownIcon, CopyIcon } from '../icons';

export interface M3MenuOption<T extends string = string> {
  value: T;
  label: string;
  hint?: string;
  disabled?: boolean;
  danger?: boolean;
}

interface PopoverCoords {
  top: number;
  left: number;
  minWidth: number;
  maxHeight: number;
}

function computePopoverCoords(
  anchor: HTMLElement,
  minWidth: number,
  alignEnd: boolean,
  itemCount: number,
): PopoverCoords {
  const rect = anchor.getBoundingClientRect();
  const vw = window.innerWidth || 1024;
  const vh = window.innerHeight || 768;
  const pad = 8;
  const estHeight = Math.min(312, itemCount * 34 + 14);
  const spaceBelow = vh - rect.bottom - pad;
  const spaceAbove = rect.top - pad;
  const openUp = spaceBelow < Math.min(estHeight, 210) && spaceAbove > spaceBelow;
  const availHeight = Math.max(120, Math.min(320, openUp ? spaceAbove : spaceBelow));
  const width = Math.min(Math.max(minWidth, rect.width), vw - pad * 2);
  let left = alignEnd ? rect.right - width : rect.left;
  left = Math.max(pad, Math.min(left, vw - width - pad));
  const top = openUp
    ? Math.max(pad, rect.top - Math.min(estHeight, availHeight) - 6)
    : Math.min(vh - pad - 80, rect.bottom + 6);
  return { top, left, minWidth: width, maxHeight: availHeight };
}

function useFloatingMenu(
  open: boolean,
  setOpen: (next: boolean) => void,
  anchorRef: { current: HTMLElement | null },
  menuRef: { current: HTMLDivElement | null },
  itemCount: number,
  minWidth: number,
  alignEnd: boolean,
): PopoverCoords | null {
  const [coords, setCoords] = useState<PopoverCoords | null>(null);

  useLayoutEffect(() => {
    if (!open || !anchorRef.current) {
      setCoords(null);
      return;
    }
    setCoords(computePopoverCoords(anchorRef.current, minWidth, alignEnd, itemCount));
  }, [open, itemCount, minWidth, alignEnd]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: Event) => {
      const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
      if (anchorRef.current && path.includes(anchorRef.current)) return;
      if (menuRef.current && path.includes(menuRef.current)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
      }
    };
    const onScrollOrResize = (e: Event) => {
      if (e.type === 'scroll' && menuRef.current) {
        const path = typeof e.composedPath === 'function' ? e.composedPath() : [];
        if (path.includes(menuRef.current)) return;
      }
      setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    window.addEventListener('keydown', onKeyDown, true);
    window.addEventListener('resize', onScrollOrResize);
    window.addEventListener('scroll', onScrollOrResize, true);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      window.removeEventListener('keydown', onKeyDown, true);
      window.removeEventListener('resize', onScrollOrResize);
      window.removeEventListener('scroll', onScrollOrResize, true);
    };
  }, [open]);

  return coords;
}

export interface M3SelectProps<T extends string> {
  value: T;
  options: ReadonlyArray<M3MenuOption<T>>;
  onChange: (value: T) => void;
  ariaLabel: string;
  title?: string;
  pill?: boolean;
  sm?: boolean;
  alignEnd?: boolean;
  minMenuWidth?: number;
  style?: JSX.CSSProperties;
}

export function M3Select<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  title,
  pill = false,
  sm = false,
  alignEnd = false,
  minMenuWidth = 176,
  style,
}: M3SelectProps<T>): JSX.Element {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const active = options.find((o) => o.value === value) ?? options[0];
  const coords = useFloatingMenu(open, setOpen, triggerRef, menuRef, options.length, minMenuWidth, alignEnd);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        class={`copi-m3-select ${pill ? 'pill' : ''} ${sm ? 'sm' : ''} ${open ? 'open' : ''}`}
        style={style}
        title={title}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span class="copi-m3-select-label">{active?.label ?? value}</span>
        <span class="copi-m3-chevron"><ChevronDownIcon size={13} /></span>
      </button>

      {open && coords && (
        <div
          ref={menuRef}
          class="copi-m3-popover"
          role="listbox"
          aria-label={ariaLabel}
          style={{
            top: `${coords.top}px`,
            left: `${coords.left}px`,
            minWidth: `${coords.minWidth}px`,
            maxHeight: `${coords.maxHeight}px`,
          }}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                disabled={opt.disabled}
                class={`copi-m3-option ${selected ? 'selected' : ''} ${opt.danger ? 'danger' : ''}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span class="copi-m3-option-check">{selected ? <CheckIcon size={13} /> : null}</span>
                <span class="copi-m3-option-label">{opt.label}</span>
                {opt.hint && <span class="copi-m3-option-hint">{opt.hint}</span>}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

export interface M3SplitCopyProps<T extends string> {
  label?: string;
  value: T;
  options: ReadonlyArray<M3MenuOption<T>>;
  disabled?: boolean;
  copyTitle?: string;
  formatAriaLabel: string;
  onCopy: () => void;
  onChange: (value: T) => void;
}

export function M3SplitCopy<T extends string>({
  label = 'Copy All',
  value,
  options,
  disabled = false,
  copyTitle,
  formatAriaLabel,
  onCopy,
  onChange,
}: M3SplitCopyProps<T>): JSX.Element {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const active = options.find((o) => o.value === value) ?? options[0];
  const coords = useFloatingMenu(open, setOpen, wrapRef, menuRef, options.length, 192, false);

  return (
    <>
      <div ref={wrapRef} class={`copi-split-btn ${open ? 'open' : ''}`}>
        <button type="button" class="copi-split-main" disabled={disabled} title={copyTitle} onClick={onCopy}>
          <CopyIcon size={13} /> {label}
        </button>
        <button
          type="button"
          class={`copi-split-trigger ${open ? 'open' : ''}`}
          aria-label={formatAriaLabel}
          aria-haspopup="listbox"
          aria-expanded={open}
          title="Choose copy & download format"
          onClick={() => setOpen((v) => !v)}
        >
          <span>{active?.label ?? value}</span>
          <span class="copi-m3-chevron"><ChevronDownIcon size={12} /></span>
        </button>
      </div>

      {open && coords && (
        <div
          ref={menuRef}
          class="copi-m3-popover"
          role="listbox"
          aria-label={formatAriaLabel}
          style={{
            top: `${coords.top}px`,
            left: `${coords.left}px`,
            minWidth: `${coords.minWidth}px`,
            maxHeight: `${coords.maxHeight}px`,
          }}
        >
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={selected}
                class={`copi-m3-option ${selected ? 'selected' : ''}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span class="copi-m3-option-check">{selected ? <CheckIcon size={13} /> : null}</span>
                <span class="copi-m3-option-label">{opt.label}</span>
                {opt.hint && <span class="copi-m3-option-hint">{opt.hint}</span>}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}

export interface M3ActionMenuItem {
  id: string;
  label: string;
  hint?: string;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export interface M3ActionMenuProps {
  label: string;
  icon?: JSX.Element;
  items: M3ActionMenuItem[];
  ariaLabel: string;
  danger?: boolean;
  disabled?: boolean;
}

export function M3ActionMenu({
  label,
  icon,
  items,
  ariaLabel,
  danger = false,
  disabled = false,
}: M3ActionMenuProps): JSX.Element {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const coords = useFloatingMenu(open, setOpen, triggerRef, menuRef, items.length, 196, true);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        class={`copi-btn sm ${danger ? 'danger' : ''} ${open ? 'open' : ''}`}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        style={{ gap: '4px', paddingInlineEnd: '9px' }}
      >
        {icon}
        <span>{label}</span>
        <span class="copi-m3-chevron" style={{ color: 'inherit' }}><ChevronDownIcon size={12} /></span>
      </button>

      {open && coords && (
        <div
          ref={menuRef}
          class="copi-m3-popover"
          role="menu"
          aria-label={ariaLabel}
          style={{
            top: `${coords.top}px`,
            left: `${coords.left}px`,
            minWidth: `${coords.minWidth}px`,
            maxHeight: `${coords.maxHeight}px`,
          }}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              disabled={item.disabled}
              class={`copi-m3-option ${item.danger ? 'danger' : ''}`}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
            >
              <span class="copi-m3-option-label">{item.label}</span>
              {item.hint && <span class="copi-m3-option-hint">{item.hint}</span>}
            </button>
          ))}
        </div>
      )}
    </>
  );
}
