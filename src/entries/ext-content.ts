import { ExtensionBridgeAdapter } from '../adapters/extension-bridge';
import { WebAdapter } from '../adapters/web-adapter';
import { isTopWindow } from '../core/tab-state';
import { sharedWatcher } from '../core/watcher';
import type { WatcherEvent } from '../types';
import { type CopiController, mountCopi } from '../ui/mount';

const FLAG = '__COPI_CONTENT_INITIALIZED__';

if (isTopWindow() && !(window as unknown as Record<string, unknown>)[FLAG]) {
  (window as unknown as Record<string, unknown>)[FLAG] = true;

  const localWeb = new WebAdapter();
  let controller: CopiController | null = null;

  const toggleOverlay = () => {
    chrome.runtime.sendMessage({ type: 'COPI_SET_TAB_CLOSED', payload: { closed: false } }, () => {
      void chrome.runtime.lastError;
    });
    if (!controller) {
      const adapter = new ExtensionBridgeAdapter(true);
      controller = mountCopi({
        adapter,
        displayMode: 'overlay',
        initialOpen: true,
        activateHooks: true,
      });
    } else {
      controller.toggle();
    }
  };

  // Hotkey Alt+Shift+C mounts overlay once; App.tsx handles subsequent toggles
  window.addEventListener('keydown', (e) => {
    if (!controller && e.altKey && e.shiftKey && e.code === 'KeyC') {
      e.preventDefault();
      toggleOverlay();
    }
  });

  // Auto-attach overlay if current hostname is in autoAttachDomains (unless closed in this tab)
  chrome.runtime.sendMessage({ type: 'COPI_GET_TAB_CLOSED' }, (closedRes) => {
    if (chrome.runtime.lastError || closedRes?.data === true) return;
    chrome.runtime.sendMessage({ type: 'COPI_GET_SETTINGS' }, (res) => {
      if (chrome.runtime.lastError) return;
      const domains: string[] = res?.data?.autoAttachDomains ?? [];
      const host = location.hostname.toLowerCase();
      if (domains.some((d) => host === d.toLowerCase() || host.endsWith(`.${d.toLowerCase()}`))) {
        toggleOverlay();
      }
    });
  });

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (!message || typeof message.type !== 'string') return false;

    if (message.type === 'COPI_COOKIE_CHANGED' && message.event) {
      sharedWatcher.pushExternalEvent(message.event as Omit<WatcherEvent, 'id'>);
      return false;
    }

    if (message.type === 'COPI_CONTENT_TOGGLE_OVERLAY') {
      toggleOverlay();
      sendResponse({ ok: true });
      return false;
    }

    if (message.type === 'COPI_CONTENT_RPC') {
      const p = (message.payload ?? {}) as Record<string, unknown>;
      const exec = async (): Promise<unknown> => {
        switch (p.action) {
          case 'GET_STORAGE':
            return localWeb.getStorage(p.area as 'localStorage' | 'sessionStorage');
          case 'SET_STORAGE':
            return localWeb.setStorageItem(
              p.area as 'localStorage' | 'sessionStorage',
              String(p.key),
              String(p.value),
            );
          case 'REMOVE_STORAGE':
            return localWeb.removeStorageItem(
              p.area as 'localStorage' | 'sessionStorage',
              String(p.key),
            );
          case 'CLEAR_STORAGE':
            return localWeb.clearStorage(p.area as 'localStorage' | 'sessionStorage');
          case 'LIST_IDB':
            return localWeb.listIndexedDbs();
          case 'READ_IDB':
            return localWeb.readIndexedDbRecords(String(p.dbName), String(p.storeName));
          case 'PUT_IDB':
            return localWeb.putIndexedDbRecord(
              String(p.dbName),
              String(p.storeName),
              p.value,
              p.key as IDBValidKey | undefined,
            );
          case 'DELETE_IDB_RECORD':
            return localWeb.deleteIndexedDbRecord(
              String(p.dbName),
              String(p.storeName),
              p.key as IDBValidKey,
            );
          case 'DELETE_IDB':
            return localWeb.deleteIndexedDbDatabase(String(p.dbName));
          case 'LIST_CACHE':
            return localWeb.listCacheBuckets();
          case 'DELETE_CACHE_ENTRY':
            return localWeb.deleteCacheEntry(String(p.cacheName), String(p.url));
          case 'DELETE_CACHE_BUCKET':
            return localWeb.deleteCacheBucket(String(p.cacheName));
          default:
            throw new Error(`Unknown content action: ${String(p.action)}`);
        }
      };

      exec()
        .then((data) => sendResponse({ ok: true, data }))
        .catch((err) => sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) }));
      return true;
    }

    return false;
  });
}
