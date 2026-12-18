import { UserscriptAdapter } from '../adapters/userscript-adapter';
import { type CopiController, mountCopi } from '../ui/mount';

declare const GM_registerMenuCommand: ((caption: string, onClick: () => void) => void) | undefined;

(function bootUserscript() {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  let controller: CopiController | null = null;
  const adapter = new UserscriptAdapter();

  const ensureMounted = (openNow: boolean, activateHooks: boolean) => {
    if (!controller) {
      controller = mountCopi({
        adapter,
        displayMode: 'overlay',
        initialOpen: openNow,
        activateHooks,
      });
    } else if (openNow) {
      controller.toggle();
    }
  };

  // Tampermonkey / Violentmonkey menu command (stays 100% passive until clicked)
  const hasMenuCmd = typeof GM_registerMenuCommand === 'function';
  if (hasMenuCmd) {
    GM_registerMenuCommand('Open / Toggle Copi (Cookie Pookie)', () => {
      ensureMounted(true, true);
    });
  }

  // Hotkey Alt+Shift+C mounts overlay once; App.tsx handles subsequent toggles
  window.addEventListener('keydown', (e) => {
    if (!controller && e.altKey && e.shiftKey && e.code === 'KeyC') {
      e.preventDefault();
      ensureMounted(true, true);
    }
  });

  // 3-finger tap gesture for Android Via Browser / mobile
  window.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches.length === 3) {
        ensureMounted(true, true);
      }
    },
    { passive: true },
  );

  // In Via Browser Scripts (no GM_registerMenuCommand), show a lightweight collapsed FAB
  // with hooks inactive until user opens or enables them.
  if (!hasMenuCmd) {
    const mountFab = () => ensureMounted(false, false);
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', mountFab, { once: true });
    } else {
      mountFab();
    }
  }
})();
