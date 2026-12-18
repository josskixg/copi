import type {
  CookieItem,
  CookieMutationInput,
  CopiSettings,
  DomainSummary,
  FreezeRule,
  SameSiteMode,
  SessionProfile,
  TabTarget,
} from '../types';

const STORAGE_KEYS = {
  profiles: 'copi_profiles_v1',
  freezeRules: 'copi_freeze_rules_v1',
  settings: 'copi_settings_v1',
} as const;

const restoringCookies = new Set<string>();

function mapChromeCookie(c: chrome.cookies.Cookie): CookieItem {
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
  };
}

function buildCookieUrl(domain: string, path = '/', secure = true): string {
  const clean = domain.replace(/^\./, '') || 'localhost';
  return `${secure ? 'https' : 'http'}://${clean}${path.startsWith('/') ? path : `/${path}`}`;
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

// Enforce Cookie Freeze rules at the browser level (including HttpOnly / Set-Cookie!)
chrome.cookies.onChanged.addListener(async (changeInfo) => {
  const c = changeInfo.cookie;
  const guardKey = `${c.domain}|${c.name}`;
  if (restoringCookies.has(guardKey)) return;

  const rules = await readStorage<FreezeRule[]>(STORAGE_KEYS.freezeRules, []);
  const matched = rules.find(
    (r) =>
      r.enabled &&
      r.target === 'cookie' &&
      r.key === c.name &&
      (!r.domain || c.domain.replace(/^\./, '').endsWith(r.domain.replace(/^\./, ''))),
  );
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
      const all = await chrome.cookies.getAll({});
      const map = new Map<string, DomainSummary>();
      for (const c of all) {
        const dom = c.domain.replace(/^\./, '') || 'localhost';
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
      const list =
        !domainFilter || domainFilter === '*'
          ? await chrome.cookies.getAll({})
          : await chrome.cookies.getAll({ domain: domainFilter });
      return list.map(mapChromeCookie);
    }

    case 'COPI_SET_COOKIE': {
      const input = payload.input as CookieMutationInput;
      const domain = input.domain || 'localhost';
      const url = input.url || buildCookieUrl(domain, input.path || '/', Boolean(input.secure));
      const guardKey = `${domain}|${input.name}`;
      restoringCookies.add(guardKey);
      try {
        await chrome.cookies.set({
          url,
          name: input.name,
          value: input.value,
          domain: input.domain && input.domain.startsWith('.') ? input.domain : undefined,
          path: input.path || '/',
          secure: Boolean(input.secure),
          httpOnly: Boolean(input.httpOnly),
          sameSite: input.sameSite && input.sameSite !== 'unspecified' ? input.sameSite : undefined,
          expirationDate: input.expirationDate,
        });
      } finally {
        setTimeout(() => restoringCookies.delete(guardKey), 300);
      }
      return true;
    }

    case 'COPI_DELETE_COOKIE': {
      const c = payload.cookie as Pick<CookieItem, 'name' | 'domain' | 'path' | 'secure' | 'storeId'>;
      const guardKey = `${c.domain}|${c.name}`;
      restoringCookies.add(guardKey);
      try {
        await chrome.cookies.remove({
          url: buildCookieUrl(c.domain, c.path || '/', Boolean(c.secure)),
          name: c.name,
          storeId: c.storeId,
        });
      } finally {
        setTimeout(() => restoringCookies.delete(guardKey), 300);
      }
      return true;
    }

    case 'COPI_CLEAR_COOKIES': {
      const domainFilter = typeof payload.domainFilter === 'string' ? payload.domainFilter : '*';
      const list =
        !domainFilter || domainFilter === '*'
          ? await chrome.cookies.getAll({})
          : await chrome.cookies.getAll({ domain: domainFilter });
      for (const c of list) {
        await chrome.cookies.remove({
          url: buildCookieUrl(c.domain, c.path, c.secure),
          name: c.name,
          storeId: c.storeId,
        });
      }
      return list.length;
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
