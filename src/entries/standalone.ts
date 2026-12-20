import { WebAdapter } from '../adapters/web-adapter';
import { sharedConsoleHook } from '../core/console-hook';
import { sharedNetworkHook } from '../core/network';
import { isTopWindow } from '../core/tab-state';
import { sharedWatcher } from '../core/watcher';
import { type CopiController, mountCopi } from '../ui/mount';
import { COPI_VERSION } from '../version';

interface CopiGlobalApi {
  version?: string;
  controller?: CopiController;
  toggle: () => void;
  destroy?: () => void;
  watcher?: typeof sharedWatcher;
  network?: typeof sharedNetworkHook;
  console?: typeof sharedConsoleHook;
  copyCookies?: () => string;
  copyLocal?: () => string;
  copySession?: () => string;
  exportBundle?: () => string;
}

declare global {
  interface Window {
    __COPI__?: CopiGlobalApi;
  }
}

(function bootStandalone() {
  if (typeof window === 'undefined' || typeof document === 'undefined' || !isTopWindow()) return;

  if (window.__COPI__ && typeof window.__COPI__.toggle === 'function') {
    window.__COPI__.toggle();
    return;
  }

  const start = () => {
    const adapter = new WebAdapter();
    const controller = mountCopi({
      adapter,
      displayMode: 'overlay',
      initialOpen: true,
      activateHooks: true,
    });

    window.__COPI__ = {
      ...window.__COPI__,
      version: COPI_VERSION,
      controller,
      toggle: () => controller.toggle(),
      destroy: () => {
        controller.destroy();
        delete window.__COPI__;
      },
      watcher: sharedWatcher,
      network: sharedNetworkHook,
      console: sharedConsoleHook,
    };
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
