import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { sharedWatcher } from '../../core/watcher';
import { CopyIcon } from '../icons';

export type DetailPaneMode = 'min' | 'open' | 'full';

const DETAIL_SIZE_KEY = '__copi_detail_size_v1__';

interface StoredDetailSize {
  wPct: number;
  hPct: number;
}

function readDetailSize(): StoredDetailSize {
  try {
    const raw = window.localStorage.getItem(DETAIL_SIZE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredDetailSize>;
      const wPct = typeof parsed.wPct === 'number' && Number.isFinite(parsed.wPct) ? Math.max(24, Math.min(76, parsed.wPct)) : 48;
      const hPct = typeof parsed.hPct === 'number' && Number.isFinite(parsed.hPct) ? Math.max(18, Math.min(86, parsed.hPct)) : 54;
      return { wPct, hPct };
    }
  } catch {
    // ignore restricted storage
  }
  return { wPct: 48, hPct: 54 };
}

function writeDetailSize(patch: Partial<StoredDetailSize>): StoredDetailSize {
  const cur = readDetailSize();
  const next: StoredDetailSize = {
    wPct: patch.wPct !== undefined ? Math.max(24, Math.min(76, Math.round(patch.wPct))) : cur.wPct,
    hPct: patch.hPct !== undefined ? Math.max(18, Math.min(86, Math.round(patch.hPct))) : cur.hPct,
  };
  sharedWatcher.withInternalMutation(() => {
    try {
      window.localStorage.setItem(DETAIL_SIZE_KEY, JSON.stringify(next));
    } catch {
      // ignore quota or restricted storage
    }
  });
  return next;
}

function applySizeVars(splitEl: HTMLElement | null, size: StoredDetailSize): void {
  if (!splitEl) return;
  splitEl.style.setProperty('--copi-detail-w', `${size.wPct}%`);
  splitEl.style.setProperty('--copi-detail-h', `${size.hPct}%`);
}

export function initialDetailMode(): DetailPaneMode {
  if (typeof window !== 'undefined' && window.innerWidth <= 720) return 'min';
  return 'open';
}

interface DetailBarProps {
  label: string;
  mode: DetailPaneMode;
  onModeChange: (next: DetailPaneMode) => void;
  onQuickCopy?: () => void;
  quickCopyTitle?: string;
}

export function DetailBar({
  label,
  mode,
  onModeChange,
  onQuickCopy,
  quickCopyTitle = 'Copy value',
}: DetailBarProps): JSX.Element {
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const splitEl = barRef.current?.closest('.copi-split') as HTMLElement | null;
    applySizeVars(splitEl, readDetailSize());
  }, [mode]);

  const stepSize = (deltaPct: number) => {
    const splitEl = barRef.current?.closest('.copi-split') as HTMLElement | null;
    if (!splitEl) return;
    const isStacked = splitEl.clientWidth <= 720;
    const cur = readDetailSize();
    if (mode === 'min') {
      if (deltaPct > 0) {
        onModeChange('open');
        const next = writeDetailSize(isStacked ? { hPct: 36 } : { wPct: 38 });
        applySizeVars(splitEl, next);
      }
      return;
    }
    if (mode === 'full') {
      if (deltaPct < 0) {
        onModeChange('open');
        const next = writeDetailSize(isStacked ? { hPct: 72 } : { wPct: 64 });
        applySizeVars(splitEl, next);
      }
      return;
    }
    const curVal = isStacked ? cur.hPct : cur.wPct;
    const rawNext = curVal + deltaPct;
    if (rawNext < 18) {
      onModeChange('min');
      return;
    }
    if (rawNext > 84) {
      onModeChange('full');
      return;
    }
    const next = writeDetailSize(isStacked ? { hPct: rawNext } : { wPct: rawNext });
    applySizeVars(splitEl, next);
  };

  const startBarDrag = (e: PointerEvent) => {
    if ((e.target as HTMLElement).closest('.copi-detail-bar-actions')) return;
    const splitEl = barRef.current?.closest('.copi-split') as HTMLElement | null;
    if (!splitEl) return;

    const isStacked = splitEl.clientWidth <= 720 || mode === 'min';
    const startX = e.clientX;
    const startY = e.clientY;
    let moved = false;
    let latestPct: number | null = null;

    if (isStacked) {
      e.preventDefault();
    }

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', cleanup);
    };

    const onMove = (ev: PointerEvent) => {
      const dx = ev.clientX - startX;
      const dy = ev.clientY - startY;
      if (!moved && Math.abs(dy) < 5 && Math.abs(dx) < 5) return;
      moved = true;

      const rect = splitEl.getBoundingClientRect();
      if (splitEl.clientWidth <= 720 || rect.width <= 720) {
        const h = Math.max(1, rect.height);
        const pct = Math.round(((rect.bottom - ev.clientY) / h) * 100);
        latestPct = pct;
        if (pct < 14) {
          onModeChange('min');
          return;
        }
        if (pct > 88) {
          onModeChange('full');
          return;
        }
        onModeChange('open');
        const clamped = Math.max(18, Math.min(86, pct));
        splitEl.style.setProperty('--copi-detail-h', `${clamped}%`);
      } else {
        const w = Math.max(1, rect.width);
        const pct = Math.round(((rect.right - ev.clientX) / w) * 100);
        latestPct = pct;
        if (pct < 16) {
          onModeChange('min');
          return;
        }
        if (pct > 86) {
          onModeChange('full');
          return;
        }
        onModeChange('open');
        const clamped = Math.max(24, Math.min(76, pct));
        splitEl.style.setProperty('--copi-detail-w', `${clamped}%`);
      }
    };

    const onUp = () => {
      cleanup();
      if (!moved) {
        onModeChange(mode === 'min' ? 'open' : 'min');
        return;
      }
      if (latestPct !== null) {
        const stackedNow = splitEl.clientWidth <= 720;
        if (latestPct >= 14 && latestPct <= 88) {
          writeDetailSize(stackedNow ? { hPct: latestPct } : { wPct: latestPct });
        }
      }
    };

    try {
      (e.currentTarget as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore synthetic pointer events
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', cleanup);
  };

  const startVerticalSplitterDrag = (e: PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const splitEl = barRef.current?.closest('.copi-split') as HTMLElement | null;
    if (!splitEl) return;

    let latestPct: number | null = null;

    const cleanup = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', cleanup);
    };

    const onMove = (ev: PointerEvent) => {
      const rect = splitEl.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const pct = Math.round(((rect.right - ev.clientX) / w) * 100);
      latestPct = pct;
      if (pct < 15) {
        onModeChange('min');
        return;
      }
      if (pct > 86) {
        onModeChange('full');
        return;
      }
      onModeChange('open');
      const clamped = Math.max(24, Math.min(76, pct));
      splitEl.style.setProperty('--copi-detail-w', `${clamped}%`);
    };

    const onUp = () => {
      cleanup();
      if (latestPct !== null && latestPct >= 15 && latestPct <= 86) {
        writeDetailSize({ wPct: latestPct });
      }
    };

    try {
      (e.currentTarget as HTMLElement | null)?.setPointerCapture?.(e.pointerId);
    } catch {
      // ignore synthetic pointer events
    }
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', cleanup);
  };

  return (
    <>
      {mode === 'open' && (
        <div
          class="copi-detail-vsplit"
          onPointerDown={startVerticalSplitterDrag}
          role="separator"
          aria-orientation="vertical"
          aria-label="Drag to resize detail width"
          title="Drag left/right to resize detail pane"
        />
      )}
      <div
        ref={barRef}
        class="copi-detail-bar"
        onPointerDown={startBarDrag}
        title="Drag to resize detail pane, or click title to Show/Hide"
      >
        <div class="copi-detail-grip" aria-hidden="true" />
        <button
          type="button"
          class="copi-detail-bar-title"
          title={mode === 'min' ? 'Show detail pane (or drag to resize)' : 'Minimize detail pane (or drag to resize)'}
        >
          <span class="copi-detail-bar-dot" aria-hidden="true" />
          <span>{label}</span>
        </button>
        <div class="copi-detail-bar-actions">
          {onQuickCopy && (
            <button
              type="button"
              class="copi-btn sm"
              style={{ height: '26px', padding: '0 8px' }}
              onClick={onQuickCopy}
              title={quickCopyTitle}
              aria-label={quickCopyTitle}
            >
              <CopyIcon size={13} />
            </button>
          )}
          {mode !== 'min' && (
            <>
              <button
                type="button"
                class="copi-btn sm"
                style={{ height: '26px', width: '26px', padding: '0' }}
                onClick={() => stepSize(-12)}
                title="Shrink detail pane"
                aria-label="Shrink detail pane"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                  <path d="M5 12h14" />
                </svg>
              </button>
              <button
                type="button"
                class="copi-btn sm"
                style={{ height: '26px', width: '26px', padding: '0' }}
                onClick={() => stepSize(12)}
                title="Enlarge detail pane"
                aria-label="Enlarge detail pane"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
                  <path d="M12 5v14M5 12h14" />
                </svg>
              </button>
            </>
          )}
          {mode === 'min' ? (
            <button
              type="button"
              class="copi-btn primary sm"
              style={{ height: '26px', padding: '0 10px' }}
              onClick={() => onModeChange('open')}
            >
              Show
            </button>
          ) : (
            <>
              <button
                type="button"
                class="copi-btn sm"
                style={{ height: '26px', padding: '0 9px' }}
                onClick={() => onModeChange(mode === 'full' ? 'open' : 'full')}
              >
                {mode === 'full' ? 'Split' : 'Full'}
              </button>
              <button
                type="button"
                class="copi-btn sm"
                style={{ height: '26px', padding: '0 9px' }}
                onClick={() => onModeChange('min')}
              >
                Hide
              </button>
            </>
          )}
        </div>
      </div>
    </>
  );
}
