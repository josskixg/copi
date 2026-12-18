import { ExtensionBridgeAdapter } from '../adapters/extension-bridge';
import { sharedWatcher } from '../core/watcher';
import type { WatcherEvent } from '../types';
import { mountCopi } from '../ui/mount';

const isPopup = document.documentElement.dataset.copiView === 'popup';
const adapter = new ExtensionBridgeAdapter(false);

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === 'COPI_COOKIE_CHANGED' && message.event) {
    sharedWatcher.pushExternalEvent(message.event as Omit<WatcherEvent, 'id'>);
  }
});

mountCopi({
  adapter,
  displayMode: 'full',
  initialOpen: true,
  isPopup,
  activateHooks: false,
});
