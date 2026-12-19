import type { JSX } from 'preact';
import type { CopiAdapter } from '../../adapters/types';
import type { AppLocale, UpdateCheckResult } from '../../types';
import type { CopiTabId, DockMode, TabDef } from '../app-helpers';
import {
  CloseIcon,
  CollapseSheetIcon,
  CookieLogoIcon,
  DockBottomIcon,
  DockFloatIcon,
  DockRightIcon,
  ExpandSheetIcon,
  ExternalIcon,
  EyeIcon,
  SunMoonIcon,
} from '../icons';

export interface AppHeaderProps {
  adapter: CopiAdapter;
  displayMode: 'overlay' | 'full';
  isPopup: boolean;
  dock: DockMode;
  theme: 'dark' | 'light';
  locale: AppLocale;
  maskSecrets: boolean;
  autoRefresh: boolean;
  sheetHeightVh: number;
  activeTab: CopiTabId;
  tabDefs: TabDef[];
  updateInfo?: UpdateCheckResult | null;
  onSheetDragStart: (e: PointerEvent) => void;
  onWindowDragStart: (e: PointerEvent) => void;
  onOpenCommandPalette: () => void;
  onToggleMaskSecrets: () => void;
  onToggleAutoRefresh: () => void;
  onToggleLocale: () => void;
  onChangeDock: (dock: DockMode) => void;
  onToggleSheetExpand: () => void;
  onToggleTheme: () => void;
  onClose: () => void;
  onChangeTab: (tab: CopiTabId) => void;
  onNotify: (msg: string) => void;
}

export function AppHeader({
  adapter,
  displayMode,
  isPopup,
  dock,
  theme,
  locale,
  maskSecrets,
  autoRefresh,
  sheetHeightVh,
  activeTab,
  tabDefs,
  updateInfo,
  onSheetDragStart,
  onWindowDragStart,
  onOpenCommandPalette,
  onToggleMaskSecrets,
  onToggleAutoRefresh,
  onToggleLocale,
  onChangeDock,
  onToggleSheetExpand,
  onToggleTheme,
  onClose,
  onChangeTab,
  onNotify,
}: AppHeaderProps): JSX.Element {
  return (
    <>
      {displayMode === 'overlay' && (
        <div
          class="copi-sheet-handle-bar"
          onPointerDown={onSheetDragStart}
          title="Drag to resize · Tap to toggle half/full"
          role="separator"
          aria-orientation="horizontal"
          aria-label="Resize bottom sheet"
        >
          <div class="copi-sheet-handle" aria-hidden="true" />
        </div>
      )}

      <div
        class={`copi-header ${displayMode === 'overlay' && dock === 'float' ? 'draggable' : ''}`}
        onPointerDown={onWindowDragStart}
      >
        <div class="copi-brand">
          <CookieLogoIcon size={22} />
          <span class="copi-brand-title">Copi</span>
          <span
            class={`copi-cap-pill ${adapter.capabilities.canReadHttpOnly ? 'god' : ''}`}
            title={adapter.capabilities.label}
          >
            {adapter.capabilities.canReadHttpOnly ? 'GOD MODE' : adapter.capabilities.runtime.toUpperCase()}
          </span>
        </div>

        <div class="copi-header-spacer" />

        {updateInfo?.hasUpdate && (
          <a
            href={updateInfo.releaseUrl}
            target="_blank"
            rel="noopener noreferrer"
            class="copi-btn primary sm"
            style={{ height: '28px', padding: '0 10px', textDecoration: 'none', flexShrink: 0 }}
            title={`New release available: v${updateInfo.latestVersion} (current v${updateInfo.currentVersion})`}
          >
            <ExternalIcon size={13} /> v{updateInfo.latestVersion}
          </a>
        )}

        <button
          type="button"
          class="copi-icon-btn copi-header-ctrlk"
          onClick={onOpenCommandPalette}
          title="Command Palette (Ctrl+K)"
          aria-label="Open Command Palette"
        >
          Ctrl+K
        </button>

        <button
          type="button"
          class={`copi-icon-btn ${maskSecrets ? 'active' : ''}`}
          onClick={onToggleMaskSecrets}
          title={maskSecrets ? 'Secrets masked (safe share mode), click to reveal' : 'Mask secret values for safe screenshots'}
          aria-label={maskSecrets ? 'Unmask secret values' : 'Mask secret values'}
          aria-pressed={maskSecrets}
        >
          <EyeIcon off={maskSecrets} />
        </button>

        <button
          type="button"
          class={`copi-icon-btn ${autoRefresh ? 'active' : ''}`}
          onClick={onToggleAutoRefresh}
          title={autoRefresh ? 'Auto-refresh ON (2s), click to pause' : 'Enable Auto-Refresh (2s)'}
          aria-label={autoRefresh ? 'Disable auto-refresh' : 'Enable auto-refresh'}
          aria-pressed={autoRefresh}
        >
          {autoRefresh ? 'LIVE' : 'Auto'}
        </button>

        <button
          type="button"
          class="copi-icon-btn"
          onClick={onToggleLocale}
          title="Toggle language (EN / ID)"
          aria-label="Toggle language"
        >
          {locale.toUpperCase()}
        </button>

        {isPopup && adapter.togglePageOverlay && (
          <button
            type="button"
            class="copi-icon-btn active"
            onClick={() => adapter.togglePageOverlay!().catch((e) => onNotify(String(e)))}
            title="Toggle In-Page Floating Overlay"
          >
            Overlay
          </button>
        )}

        {adapter.openDashboard && (
          <button
            type="button"
            class="copi-icon-btn"
            onClick={() => adapter.openDashboard!()}
            title="Open Full-Page Cross-Origin Dashboard"
          >
            <ExternalIcon /> Full Tab
          </button>
        )}

        {displayMode === 'overlay' && (
          <div class="copi-segmented" role="group" aria-label="Panel dock position">
            <button
              type="button"
              class={`copi-seg-btn ${dock === 'float' ? 'active' : ''}`}
              onClick={() => onChangeDock('float')}
              title="Floating Window"
              aria-label="Floating Window"
              aria-pressed={dock === 'float'}
            >
              <DockFloatIcon />
            </button>
            <button
              type="button"
              class={`copi-seg-btn ${dock === 'bottom' ? 'active' : ''}`}
              onClick={() => onChangeDock('bottom')}
              title="Dock Bottom"
              aria-label="Dock Bottom"
              aria-pressed={dock === 'bottom'}
            >
              <DockBottomIcon />
            </button>
            <button
              type="button"
              class={`copi-seg-btn ${dock === 'right' ? 'active' : ''}`}
              onClick={() => onChangeDock('right')}
              title="Dock Right"
              aria-label="Dock Right"
              aria-pressed={dock === 'right'}
            >
              <DockRightIcon />
            </button>
          </div>
        )}

        {displayMode === 'overlay' && (
          <button
            type="button"
            class="copi-icon-btn copi-mobile-size-btn"
            onClick={onToggleSheetExpand}
            title={sheetHeightVh >= 86 ? 'Shrink panel (48vh)' : 'Expand panel (95vh)'}
            aria-label={sheetHeightVh >= 86 ? 'Shrink panel' : 'Expand panel'}
          >
            {sheetHeightVh >= 86 ? <CollapseSheetIcon /> : <ExpandSheetIcon />}
          </button>
        )}

        <button
          type="button"
          class="copi-icon-btn"
          onClick={onToggleTheme}
          title={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`}
          aria-label={`Switch to ${theme === 'dark' ? 'Light' : 'Dark'} theme`}
        >
          <SunMoonIcon dark={theme === 'dark'} />
        </button>

        {displayMode === 'overlay' && (
          <button
            type="button"
            class="copi-icon-btn"
            onClick={onClose}
            title="Minimize to floating button (Alt+Shift+C)"
            aria-label="Minimize panel"
          >
            <CloseIcon />
          </button>
        )}
      </div>

      <div class="copi-tabs">
        {tabDefs.map((t) => (
          <button
            key={t.id}
            type="button"
            class={`copi-tab ${activeTab === t.id ? 'active' : ''}`}
            onClick={() => onChangeTab(t.id)}
          >
            <span>{t.label}</span>
            {t.count !== undefined && <span class="copi-tab-count">{t.count}</span>}
          </button>
        ))}
      </div>
    </>
  );
}
