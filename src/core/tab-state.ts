const TAB_CLOSED_MARKER = '__COPI_TAB_CLOSED__';
const TAB_CLOSED_SESSION_KEY = '__copi_tab_closed_v1__';

export function isTopWindow(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.top === window.self;
  } catch {
    return false;
  }
}

export function hasTabClosedMarker(winName: string): boolean {
  return typeof winName === 'string' && winName.includes(TAB_CLOSED_MARKER);
}

export function applyTabClosedMarker(winName: string, closed: boolean): string {
  const safe = typeof winName === 'string' ? winName : '';
  const stripped = safe
    .split('\n')
    .filter((part) => part !== TAB_CLOSED_MARKER && part.trim() !== TAB_CLOSED_MARKER)
    .join('\n')
    .replace(TAB_CLOSED_MARKER, '');
  if (!closed) return stripped;
  return stripped ? `${stripped}\n${TAB_CLOSED_MARKER}` : TAB_CLOSED_MARKER;
}

export function readTabClosedState(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (hasTabClosedMarker(window.name)) return true;
  } catch {
    // ignore restricted window.name
  }
  try {
    return window.sessionStorage.getItem(TAB_CLOSED_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

export function writeTabClosedState(closed: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    window.name = applyTabClosedMarker(window.name, closed);
  } catch {
    // ignore restricted window.name
  }
  try {
    if (closed) window.sessionStorage.setItem(TAB_CLOSED_SESSION_KEY, '1');
    else window.sessionStorage.removeItem(TAB_CLOSED_SESSION_KEY);
  } catch {
    // ignore restricted sessionStorage
  }
}

// Background-safe in-memory + chrome.storage.session tracker for MV3 extension tabId
const closedTabIds = new Set<number>();
const SESSION_TABS_KEY = 'copi_closed_fab_tabs_v1';

export async function initClosedTabsFromSession(): Promise<void> {
  try {
    if (typeof chrome === 'undefined' || !chrome.storage?.session) return;
    const res = await chrome.storage.session.get(SESSION_TABS_KEY);
    const list = res[SESSION_TABS_KEY];
    if (Array.isArray(list)) {
      for (const id of list) {
        if (typeof id === 'number') closedTabIds.add(id);
      }
    }
  } catch {
    // ignore unavailable session storage
  }
}

function persistClosedTabs(): void {
  try {
    if (typeof chrome === 'undefined' || !chrome.storage?.session) return;
    void chrome.storage.session.set({ [SESSION_TABS_KEY]: Array.from(closedTabIds) });
  } catch {
    // ignore
  }
}

export function isExtensionTabClosed(tabId: number | undefined): boolean {
  return typeof tabId === 'number' && closedTabIds.has(tabId);
}

export function setExtensionTabClosed(tabId: number | undefined, closed: boolean): void {
  if (typeof tabId !== 'number') return;
  if (closed) closedTabIds.add(tabId);
  else closedTabIds.delete(tabId);
  persistClosedTabs();
}
