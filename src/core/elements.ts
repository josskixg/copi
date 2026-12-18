import type { PickedElementInfo } from '../types';

const COPI_HOST_ID = 'copi-cookie-pookie-host';
const HIGHLIGHT_ID = 'copi-element-picker-box';

function escapeCssIdent(val: string): string {
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(val);
  }
  return val.replace(/[^a-zA-Z0-9_-]/g, '\\$&');
}

export function buildCssSelector(el: Element): string {
  if (el.id) return `#${escapeCssIdent(el.id)}`;
  const parts: string[] = [];
  let cur: Element | null = el;
  let depth = 0;

  while (cur && cur.nodeType === 1 && cur.tagName.toLowerCase() !== 'html' && depth < 6) {
    let seg = cur.tagName.toLowerCase();
    if (cur.id) {
      parts.unshift(`#${escapeCssIdent(cur.id)}`);
      break;
    }
    const classes = Array.from(cur.classList)
      .filter((c) => c && !c.startsWith('copi-'))
      .slice(0, 2);
    if (classes.length > 0) {
      seg += classes.map((c) => `.${escapeCssIdent(c)}`).join('');
    }
    const parent: Element | null = cur.parentElement;
    if (parent) {
      const sameTag = Array.from(parent.children).filter((ch) => ch.tagName === cur!.tagName);
      if (sameTag.length > 1) {
        const idx = sameTag.indexOf(cur) + 1;
        seg += `:nth-of-type(${idx})`;
      }
    }
    parts.unshift(seg);
    cur = parent;
    depth++;
  }
  return parts.join(' > ') || el.tagName.toLowerCase();
}

export function buildXPath(el: Element): string {
  if (el.id) return `//*[@id="${el.id}"]`;
  const parts: string[] = [];
  let cur: Element | null = el;

  while (cur && cur.nodeType === 1) {
    const tag = cur.tagName.toLowerCase();
    let idx = 1;
    let sib = cur.previousElementSibling;
    while (sib) {
      if (sib.tagName === cur.tagName) idx++;
      sib = sib.previousElementSibling;
    }
    parts.unshift(`${tag}[${idx}]`);
    cur = cur.parentElement;
  }
  return `/${parts.join('/')}`;
}

export function describeElement(el: Element): PickedElementInfo {
  const rect = el.getBoundingClientRect();
  const cs = window.getComputedStyle(el);
  const htmlRaw = el.outerHTML || '';
  return {
    tag: el.tagName.toLowerCase(),
    id: el.id || '',
    classes: Array.from(el.classList),
    selector: buildCssSelector(el),
    xpath: buildXPath(el),
    textPreview: (el.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 120),
    html: htmlRaw.length > 1800 ? `${htmlRaw.slice(0, 1800)}\n…` : htmlRaw,
    rect: {
      width: Math.round(rect.width),
      height: Math.round(rect.height),
      x: Math.round(rect.left),
      y: Math.round(rect.top),
    },
    styles: {
      display: cs.display,
      position: cs.position,
      color: cs.color,
      background: cs.backgroundColor,
      font: `${cs.fontSize} ${cs.fontFamily.split(',')[0]}`,
      padding: cs.padding,
      zIndex: cs.zIndex,
    },
  };
}

let activeStop: (() => void) | null = null;
let lastPickedElement: Element | null = null;

export function getLastPickedElement(): Element | null {
  return lastPickedElement;
}

export function stopElementPicker(): void {
  if (activeStop) {
    activeStop();
    activeStop = null;
  }
}

export function startElementPicker(onPicked: (info: PickedElementInfo) => void): () => void {
  stopElementPicker();

  const box = document.createElement('div');
  box.id = HIGHLIGHT_ID;
  box.style.cssText = [
    'position:fixed',
    'pointer-events:none',
    'z-index:2147483645',
    'border:2px solid #ffb96e',
    'background:rgba(255,185,110,0.16)',
    'border-radius:4px',
    'transition:all 40ms linear',
    'display:none',
  ].join(';');
  document.documentElement.appendChild(box);

  const isCopiNode = (node: EventTarget | null): boolean => {
    if (!(node instanceof Node)) return false;
    const host = document.getElementById(COPI_HOST_ID);
    return Boolean(host && (node === host || host.contains(node)));
  };

  const onMove = (e: MouseEvent | PointerEvent) => {
    const target = document.elementFromPoint(e.clientX, e.clientY);
    if (!target || isCopiNode(target) || target.id === HIGHLIGHT_ID) {
      box.style.display = 'none';
      return;
    }
    const r = target.getBoundingClientRect();
    box.style.display = 'block';
    box.style.left = `${r.left}px`;
    box.style.top = `${r.top}px`;
    box.style.width = `${r.width}px`;
    box.style.height = `${r.height}px`;
  };

  const onClick = (e: MouseEvent) => {
    if (isCopiNode(e.target)) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    const target = document.elementFromPoint(e.clientX, e.clientY);
    if (target && !isCopiNode(target) && target.id !== HIGHLIGHT_ID) {
      lastPickedElement = target;
      onPicked(describeElement(target));
    }
    stopElementPicker();
  };

  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      stopElementPicker();
    }
  };

  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('click', onClick, true);
  window.addEventListener('keydown', onKey, true);

  const stop = () => {
    window.removeEventListener('pointermove', onMove, true);
    window.removeEventListener('click', onClick, true);
    window.removeEventListener('keydown', onKey, true);
    box.remove();
  };
  activeStop = stop;
  return stop;
}
