import { render } from 'preact';
import type { CopiAdapter } from '../adapters/types';
import { sharedConsoleHook } from '../core/console-hook';
import { sharedNetworkHook } from '../core/network';
import { sharedWatcher } from '../core/watcher';
import { isTopWindow } from '../core/tab-state';
import { COPI_VERSION } from '../version';
import { App } from './App';
import { COPI_STYLES } from './styles';

const HOST_ELEMENT_ID = 'copi-cookie-pookie-host';

export interface MountOptions {
  adapter: CopiAdapter;
  displayMode: 'overlay' | 'full';
  initialOpen?: boolean;
  isPopup?: boolean;
  activateHooks?: boolean;
}

export interface CopiController {
  toggle: () => void;
  destroy: () => void;
  host: HTMLElement;
}

let activeController: CopiController | null = null;

export function mountCopi(options: MountOptions): CopiController {
  if (options.displayMode === 'overlay' && !isTopWindow()) {
    return {
      host: document.createElement('div'),
      toggle: () => {},
      destroy: () => {},
    };
  }
  if (activeController && options.displayMode === 'overlay') {
    activeController.toggle();
    return activeController;
  }

  if (options.activateHooks && options.adapter.capabilities.canHookPage) {
    sharedWatcher.install();
    sharedNetworkHook.install();
    sharedConsoleHook.install();
  }

  const existing = document.getElementById(HOST_ELEMENT_ID);
  if (existing) existing.remove();

  const host = document.createElement('div');
  host.id = HOST_ELEMENT_ID;
  host.setAttribute('data-copi-version', COPI_VERSION);

  const shadow = host.attachShadow({ mode: 'open' });
  const styleEl = document.createElement('style');
  styleEl.textContent = COPI_STYLES;
  shadow.appendChild(styleEl);

  const mountNode = document.createElement('div');
  shadow.appendChild(mountNode);

  (document.documentElement || document.body).appendChild(host);

  render(
    <App
      adapter={options.adapter}
      displayMode={options.displayMode}
      initialOpen={options.initialOpen ?? true}
      isPopup={options.isPopup}
    />,
    mountNode,
  );

  const controller: CopiController = {
    host,
    toggle: () => {
      window.dispatchEvent(new CustomEvent('copi:toggle-panel'));
    },
    destroy: () => {
      render(null, mountNode);
      host.remove();
      sharedWatcher.uninstall();
      sharedNetworkHook.uninstall();
      sharedConsoleHook.uninstall();
      if (activeController === controller) {
        activeController = null;
      }
    },
  };

  if (options.displayMode === 'overlay') {
    activeController = controller;
  }

  return controller;
}
