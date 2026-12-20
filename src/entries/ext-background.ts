import { domainMatchesScope, mergeCookieLists, stripLeadingDot } from '../core/cookie-utils';
import { DEFAULT_SNIPPETS } from '../core/page-utils';
import { fetchLatestReleaseInfo, UPDATE_CHECK_TTL_MS } from '../core/update-check';
import { initClosedTabsFromSession, isExtensionTabClosed, setExtensionTabClosed } from '../core/tab-state';
import { clearWebRequests, getWebRequests, installWebRequestCapture, setWebRequestPaused } from './ext-webrequest';
import type {
  CookieItem,
  CookieMutationInput,
  CopiSettings,
  DomainSummary,
  FreezeRule,
  SameSiteMode,
  SessionProfile,
  SnippetItem,
  TabTarget,
} from '../types';

const STORAGE_KEYS = {
  profiles: 'copi_profiles_v1',
  freezeRules: 'copi_freeze_rules_v1',
  settings: 'copi_settings_v1',
  snippets: 'copi_snippets_v1',
  updateCache: 'copi_update_cache_v1',
} as const;

installWebRequestCapture();
void initClosedTabsFromSession();

const restoringCookies = new Set<string>();

function mapChromeCookie(c: chrome.cookies.Cookie): CookieItem {
  const pk = (c as unknown as { partitionKey?: { topLevelSite?: string } }).partitionKey;
  return {
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    secure: c.secure,
    httpOnly: c.httpOnly,
    sameSite: (c.sameSite as SameSiteMode) || 'unspecified',
    expirationDate: c.expirationDate,
    hostOnly: c.hostOnly,
    session: c.session,
    storeId: c.storeId,
    partitionKey: pk?.topLevelSite,
  };
}

function normalizeDomain(domain: string): string {
  return stripLeadingDot(domain);
}

async function queryStoreCookies(storeId?: string): Promise<CookieItem[]> {
  const baseDetails = storeId ? { storeId } : {};
  const primary = await chrome.cookies.getAll(baseDetails).then((arr) => arr.map(mapChromeCookie)).catch(() => []);
  // Also query CHIPS / partitioned cookies (Chromium 118+ requires partitionKey: {})
  let partitioned: CookieItem[] = [];
  try {
    const detailsWithPartition = { ...baseDetails, partitionKey: {} } as chrome.cookies.GetAllDetails;
    partitioned = (await chrome.cookies.getAll(detailsWithPartition)).map(mapChromeCookie);
  } catch {
    // Older browsers without CHIPS partitionKey support ignore safely
  }
  return mergeCookieLists(primary, partitioned);
}

async function getAllCookiesAcrossStores(domainFilter?: string): Promise<CookieItem[]> {
  let storeIds: string[] = [];
  try {
    const stores = await chrome.cookies.getAllCookieStores();
    storeIds = stores.map((s) => s.id).filter(Boolean);
  } catch {
    storeIds = [];
  }
  let merged: CookieItem[] = [];
  if (storeIds.length === 0) {
    merged = await queryStoreCookies();
  } else {
    for (const id of storeIds) {
      merged = mergeCookieLists(merged, await queryStoreCookies(id));
    }
  }
  if (!domainFilter || domainFilter === '*') return merged;
  return merged.filter((c) => domainMatchesScope(c.domain, domainFilter, true));
}

function buildCookieUrl(domain: string, path = '/', secure = true): string {
  const clean = domain.replace(/^\./, '') || 'localhost';
  return `${secure ? 'https' : 'http'}://${clean}${path.startsWith('/') ? path : `/${path}`}`;
}

function makeGuardKey(domain: string, path: string | undefined, name: string, storeId?: string): string {
  return `${normalizeDomain(domain)}|${path || '/'}|${name}|${storeId ?? ''}`;
}

function isDomainProtected(domain: string, protectedList: string[]): boolean {
  const clean = normalizeDomain(domain);
  return protectedList.some((p) => {
    const np = normalizeDomain(p);
    return np !== '' && (clean === np || clean.endsWith(`.${np}`));
  });
}

async function removeCookiesMatching(domainFilter: string, protectedDomains: string[]): Promise<number> {
  const list = await getAllCookiesAcrossStores(domainFilter);
  let removed = 0;
  for (const c of list) {
    if (isDomainProtected(c.domain, protectedDomains)) continue;
    const removeDetails = {
      url: buildCookieUrl(c.domain, c.path, c.secure),
      name: c.name,
      storeId: c.storeId,
      ...(c.partitionKey ? { partitionKey: { topLevelSite: c.partitionKey } } : {}),
    } as chrome.cookies.CookieDetails;
    await chrome.cookies.remove(removeDetails);
    removed++;
  }
  return removed;
}

async function readStorage<T>(key: string, fallback: T): Promise<T> {
  const res = await chrome.storage.local.get(key);
  return (res[key] as T) ?? fallback;
}

async function writeStorage(key: string, value: unknown): Promise<void> {
  await chrome.storage.local.set({ [key]: value });
}

async function getActiveHttpTab(): Promise<chrome.tabs.Tab | null> {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (tab && tab.id !== undefined && tab.url && /^https?:\/\//i.test(tab.url)) {
    return tab;
  }
  const all = await chrome.tabs.query({});
  return all.find((t) => t.id !== undefined && t.url && /^https?:\/\//i.test(t.url)) ?? null;
}

async function sendToTab<T>(tabId: number, message: Record<string, unknown>): Promise<T> {
  try {
    return (await chrome.tabs.sendMessage(tabId, message)) as T;
  } catch {
    // Inject content script on demand if tab was opened before extension install
    await chrome.scripting.executeScript({
      target: { tabId },
      files: ['content.js'],
    });
    return (await chrome.tabs.sendMessage(tabId, message)) as T;
  }
}

async function updateActionBadge(tabId?: number): Promise<void> {
  try {
    let tab: chrome.tabs.Tab | null = null;
    if (tabId !== undefined) tab = await chrome.tabs.get(tabId).catch(() => null);
    if (!tab) tab = await getActiveHttpTab();
    if (!tab?.id || !tab.url || !/^https?:\/\//i.test(tab.url)) {
      chrome.action.setBadgeText({ text: '' });
      return;
    }
    const host = new URL(tab.url).hostname;
    const list = await getAllCookiesAcrossStores(host);
    chrome.action.setBadgeText({ tabId: tab.id, text: list.length > 0 ? String(list.length) : '' });
    chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#8b5000' });
  } catch {
    // Ignore badge update errors
  }
}

chrome.tabs.onActivated.addListener((info) => {
  updateActionBadge(info.tabId);
});
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === 'complete' || changeInfo.url) updateActionBadge(tabId);
});
chrome.tabs.onRemoved.addListener((tabId) => setExtensionTabClosed(tabId, false));

// Enforce Cookie Freeze rules at the browser level (including HttpOnly / Set-Cookie!)
// and broadcast live cookie mutations to extension overlays/dashboards.
chrome.cookies.onChanged.addListener(async (changeInfo) => {
  const c = changeInfo.cookie;
  const guardKey = makeGuardKey(c.domain, c.path, c.name, c.storeId);
  updateActionBadge();

  if (restoringCookies.has(guardKey)) return;

  const rules = await readStorage<FreezeRule[]>(STORAGE_KEYS.freezeRules, []);
  const matched = rules.find(
    (r) =>
      r.enabled &&
      r.target === 'cookie' &&
      r.key === c.name &&
      (!r.domain || c.domain.replace(/^\./, '').endsWith(r.domain.replace(/^\./, ''))),
  );

  // Broadcast live cookie change (including HttpOnly server Set-Cookie!)
  const broadcastEvent = {
    type: 'COPI_COOKIE_CHANGED',
    event: {
      timestamp: Date.now(),
      target: 'cookie',
      action: matched && matched.lockedValue !== null ? 'blocked' : changeInfo.removed ? 'remove' : 'set',
      key: `${c.name}`,
      before: changeInfo.removed ? c.value : null,
      after: changeInfo.removed ? null : c.value,
      stack: `Source: chrome.cookies.onChanged (${changeInfo.cause})\nDomain: ${c.domain}${c.path}\nHttpOnly: ${Boolean(c.httpOnly)} · Secure: ${Boolean(c.secure)}`,
      caller: `${c.httpOnly ? '[HttpOnly] ' : ''}${c.domain} (${changeInfo.cause})`,
      source: 'extension',
    },
  };
  chrome.runtime.sendMessage(broadcastEvent).catch(() => {});
  chrome.tabs.query({ active: true, currentWindow: true }).then((tabs) => {
    for (const t of tabs) {
      if (t.id !== undefined) chrome.tabs.sendMessage(t.id, broadcastEvent).catch(() => {});
    }
  }).catch(() => {});

  if (!matched) return;

  // If removed or mutated to different value, restore lockedValue
  if (matched.lockedValue !== null && (changeInfo.removed || c.value !== matched.lockedValue)) {
    restoringCookies.add(guardKey);
    try {
      await chrome.cookies.set({
        url: buildCookieUrl(c.domain, c.path, c.secure),
        name: c.name,
        value: matched.lockedValue,
        domain: c.hostOnly ? undefined : c.domain,
        path: c.path,
        secure: c.secure,
        httpOnly: c.httpOnly,
        sameSite: c.sameSite,
        expirationDate: c.expirationDate,
        storeId: c.storeId,
      });
    } catch {
      // Ignore restore errors
    } finally {
      setTimeout(() => restoringCookies.delete(guardKey), 300);
    }
  }
});

async function handleRpc(
  type: string,
  payload: Record<string, unknown> = {},
  sender?: chrome.runtime.MessageSender,
): Promise<unknown> {
  switch (type) {
    case 'COPI_GET_CONTEXT': {
      const requestedTabId = typeof payload.tabId === 'number' ? payload.tabId : sender?.tab?.id;
      let tab: chrome.tabs.Tab | null = null;
      if (requestedTabId !== undefined) {
        tab = await chrome.tabs.get(requestedTabId).catch(() => null);
      }
      if (!tab) tab = await getActiveHttpTab();
      if (tab?.url && /^https?:\/\//i.test(tab.url)) {
        const u = new URL(tab.url);
        return { origin: u.origin, domain: u.hostname, url: u.href };
      }
      return { origin: 'chrome-extension://copi', domain: '*', url: 'https://example.com/' };
    }

    case 'COPI_LIST_DOMAINS': {
      const all = await getAllCookiesAcrossStores('*');
      const map = new Map<string, DomainSummary>();
      for (const c of all) {
        const dom = normalizeDomain(c.domain) || 'localhost';
        const cur = map.get(dom) ?? { domain: dom, count: 0, httpOnlyCount: 0 };
        cur.count++;
        if (c.httpOnly) cur.httpOnlyCount++;
        map.set(dom, cur);
      }
      return Array.from(map.values()).sort((a, b) => b.count - a.count);
    }

    case 'COPI_LIST_TABS': {
      const tabs = await chrome.tabs.query({});
      const result: TabTarget[] = [];
      for (const t of tabs) {
        if (t.id === undefined || !t.url || !/^https?:\/\//i.test(t.url)) continue;
        try {
          const u = new URL(t.url);
          result.push({
            id: t.id,
            title: t.title || u.hostname,
            url: u.href,
            origin: u.origin,
            active: Boolean(t.active),
          });
        } catch {
          // ignore invalid URL
        }
      }
      return result;
    }

    case 'COPI_GET_COOKIES': {
      const domainFilter = typeof payload.domainFilter === 'string' ? payload.domainFilter : '*';
      return getAllCookiesAcrossStores(domainFilter);
    }

    case 'COPI_SET_COOKIE': {
      const input = payload.input as CookieMutationInput;
      const domain = input.domain || 'localhost';
      const path = input.path || '/';
      const url = input.url || buildCookieUrl(domain, path, Boolean(input.secure));
      const guardKey = makeGuardKey(domain, path, input.name, input.storeId);
      restoringCookies.add(guardKey);
      try {
        const setDetails = {
          url,
          name: input.name,
          value: input.value,
          domain: input.domain && input.domain.startsWith('.') ? input.domain : undefined,
          path,
          secure: Boolean(input.secure),
          httpOnly: Boolean(input.httpOnly),
          sameSite: input.sameSite && input.sameSite !== 'unspecified' ? input.sameSite : undefined,
          expirationDate: input.expirationDate,
          storeId: input.storeId,
          ...(input.partitionKey ? { partitionKey: { topLevelSite: input.partitionKey } } : {}),
        } as chrome.cookies.SetDetails;
        await chrome.cookies.set(setDetails);
      } finally {
        setTimeout(() => restoringCookies.delete(guardKey), 300);
      }
      return true;
    }

    case 'COPI_DELETE_COOKIE': {
      const c = payload.cookie as Pick<CookieItem, 'name' | 'domain' | 'path' | 'secure' | 'storeId' | 'partitionKey'>;
      const guardKey = makeGuardKey(c.domain, c.path, c.name, c.storeId);
      restoringCookies.add(guardKey);
      try {
        const removeDetails = {
          url: buildCookieUrl(c.domain, c.path || '/', Boolean(c.secure)),
          name: c.name,
          storeId: c.storeId,
          ...(c.partitionKey ? { partitionKey: { topLevelSite: c.partitionKey } } : {}),
        } as chrome.cookies.CookieDetails;
        await chrome.cookies.remove(removeDetails);
      } finally {
        setTimeout(() => restoringCookies.delete(guardKey), 300);
      }
      return true;
    }

    case 'COPI_CLEAR_COOKIES': {
      const domainFilter = typeof payload.domainFilter === 'string' ? payload.domainFilter : '*';
      const settings = await readStorage<Partial<CopiSettings>>(STORAGE_KEYS.settings, {});
      return removeCookiesMatching(domainFilter, settings.protectedDomains ?? []);
    }

    case 'COPI_TAB_RPC': {
      let tabId = typeof payload.tabId === 'number' ? payload.tabId : undefined;
      if (tabId === undefined) {
        const active = await getActiveHttpTab();
        tabId = active?.id;
      }
      if (tabId === undefined) {
        throw new Error('Tidak ada tab HTTP/HTTPS yang dapat diakses untuk inspeksi storage.');
      }
      const res = await sendToTab<{ ok: boolean; data?: unknown; error?: string }>(tabId, {
        type: 'COPI_CONTENT_RPC',
        payload,
      });
      if (!res?.ok) throw new Error(res?.error || 'Tab RPC failed');
      return res.data;
    }

    case 'COPI_LIST_PROFILES':
      return readStorage<SessionProfile[]>(STORAGE_KEYS.profiles, []);

    case 'COPI_SAVE_PROFILE': {
      const profile = payload.profile as SessionProfile;
      const list = await readStorage<SessionProfile[]>(STORAGE_KEYS.profiles, []);
      const idx = list.findIndex((p) => p.id === profile.id);
      if (idx >= 0) list[idx] = profile;
      else list.unshift(profile);
      await writeStorage(STORAGE_KEYS.profiles, list);
      return true;
    }

    case 'COPI_DELETE_PROFILE': {
      const id = String(payload.id);
      const list = (await readStorage<SessionProfile[]>(STORAGE_KEYS.profiles, [])).filter((p) => p.id !== id);
      await writeStorage(STORAGE_KEYS.profiles, list);
      return true;
    }

    case 'COPI_GET_FREEZE_RULES':
      return readStorage<FreezeRule[]>(STORAGE_KEYS.freezeRules, []);

    case 'COPI_SAVE_FREEZE_RULES':
      await writeStorage(STORAGE_KEYS.freezeRules, payload.rules ?? []);
      return true;

    case 'COPI_GET_SETTINGS':
      return readStorage<Partial<CopiSettings>>(STORAGE_KEYS.settings, {});

    case 'COPI_SAVE_SETTINGS':
      await writeStorage(STORAGE_KEYS.settings, payload.settings ?? {});
      return true;

    case 'COPI_LIST_SNIPPETS': {
      const saved = await readStorage<SnippetItem[]>(STORAGE_KEYS.snippets, []);
      return Array.isArray(saved) && saved.length > 0 ? saved : [...DEFAULT_SNIPPETS];
    }

    case 'COPI_SAVE_SNIPPETS':
      await writeStorage(STORAGE_KEYS.snippets, payload.snippets ?? []);
      return true;

    case 'COPI_CLEAR_UNPROTECTED': {
      const protectedList = Array.isArray(payload.protectedDomains)
        ? payload.protectedDomains.map((d) => String(d)).filter(Boolean)
        : [];
      return removeCookiesMatching('*', protectedList);
    }

    case 'COPI_OPEN_DASHBOARD': {
      await chrome.tabs.create({ url: chrome.runtime.getURL('dashboard.html') });
      return true;
    }

    case 'COPI_TOGGLE_ACTIVE_OVERLAY': {
      const tab = await getActiveHttpTab();
      if (!tab?.id) throw new Error('Buka halaman web HTTP/HTTPS terlebih dahulu untuk In-Page Overlay.');
      await sendToTab(tab.id, { type: 'COPI_CONTENT_TOGGLE_OVERLAY' });
      return true;
    }

    case 'COPI_GET_WEBREQUESTS': {
      const tabId = typeof payload.tabId === 'number' ? payload.tabId : undefined;
      return getWebRequests(tabId);
    }

    case 'COPI_CLEAR_WEBREQUESTS': {
      const tabId = typeof payload.tabId === 'number' ? payload.tabId : undefined;
      clearWebRequests(tabId);
      return true;
    }

    case 'COPI_SET_WEBREQUEST_PAUSED':
      return setWebRequestPaused(Boolean(payload.paused));

    case 'COPI_GET_TAB_CLOSED':
      return isExtensionTabClosed(sender?.tab?.id);

    case 'COPI_SET_TAB_CLOSED':
      setExtensionTabClosed(sender?.tab?.id, Boolean(payload.closed));
      return true;

    case 'COPI_CHECK_UPDATE': {
      const force = Boolean(payload.force);
      if (!force) {
        const cached = await readStorage<{ checkedAt?: number } | null>(STORAGE_KEYS.updateCache, null);
        if (cached && typeof cached.checkedAt === 'number' && Date.now() - cached.checkedAt < UPDATE_CHECK_TTL_MS) {
          return cached;
        }
      }
      const result = await fetchLatestReleaseInfo();
      await writeStorage(STORAGE_KEYS.updateCache, result);
      return result;
    }

    default:
      throw new Error(`Unknown Copi RPC: ${type}`);
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || typeof message.type !== 'string' || !message.type.startsWith('COPI_')) {
    return false;
  }
  handleRpc(message.type, message.payload ?? {}, sender)
    .then((data) => sendResponse({ ok: true, data }))
    .catch((err) => sendResponse({ ok: false, error: err instanceof Error ? err.message : String(err) }));
  return true;
});
