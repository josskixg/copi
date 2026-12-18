import type { CacheBucketInfo, CacheEntryInfo, IndexedDbInfo, IndexedDbRecord, IndexedDbStoreInfo } from '../types';

function promisifyRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed'));
  });
}

function openDatabase(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(name);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error(`Cannot open IndexedDB: ${name}`));
    req.onblocked = () => reject(new Error(`IndexedDB blocked: ${name}`));
  });
}

export async function listIndexedDbs(): Promise<IndexedDbInfo[]> {
  if (typeof indexedDB === 'undefined') return [];
  const dbsApi = indexedDB as IDBFactory & { databases?: () => Promise<Array<{ name?: string; version?: number }>> };
  if (typeof dbsApi.databases !== 'function') return [];

  const metaList = await dbsApi.databases();
  const result: IndexedDbInfo[] = [];

  for (const meta of metaList) {
    if (!meta.name) continue;
    let db: IDBDatabase | null = null;
    try {
      db = await openDatabase(meta.name);
      const stores: IndexedDbStoreInfo[] = [];
      const storeNames = Array.from(db.objectStoreNames);
      if (storeNames.length > 0) {
        const tx = db.transaction(storeNames, 'readonly');
        for (const sName of storeNames) {
          const store = tx.objectStore(sName);
          const count = await promisifyRequest(store.count());
          stores.push({
            name: sName,
            keyPath: store.keyPath,
            autoIncrement: store.autoIncrement,
            count,
          });
        }
      }
      result.push({
        name: db.name,
        version: db.version,
        stores,
      });
    } catch {
      result.push({
        name: meta.name,
        version: meta.version ?? 1,
        stores: [],
      });
    } finally {
      db?.close();
    }
  }

  return result;
}

export async function readIndexedDbRecords(
  dbName: string,
  storeName: string,
  limit = 100,
): Promise<IndexedDbRecord[]> {
  const db = await openDatabase(dbName);
  try {
    return await new Promise<IndexedDbRecord[]>((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const records: IndexedDbRecord[] = [];
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (!cursor || records.length >= limit) {
          resolve(records);
          return;
        }
        records.push({
          key: typeof cursor.key === 'string' || typeof cursor.key === 'number'
            ? String(cursor.key)
            : JSON.stringify(cursor.key),
          rawKey: cursor.key,
          value: cursor.value,
        });
        cursor.continue();
      };
      cursorReq.onerror = () => reject(cursorReq.error ?? new Error('Cursor failed'));
    });
  } finally {
    db.close();
  }
}

export async function putIndexedDbRecord(
  dbName: string,
  storeName: string,
  value: unknown,
  key?: IDBValidKey,
): Promise<void> {
  const db = await openDatabase(dbName);
  try {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    if (store.keyPath !== null || key === undefined) {
      await promisifyRequest(store.put(value));
    } else {
      await promisifyRequest(store.put(value, key));
    }
  } finally {
    db.close();
  }
}

export async function deleteIndexedDbRecord(
  dbName: string,
  storeName: string,
  key: IDBValidKey,
): Promise<void> {
  const db = await openDatabase(dbName);
  try {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    await promisifyRequest(store.delete(key));
  } finally {
    db.close();
  }
}

export async function deleteIndexedDbDatabase(dbName: string): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const req = indexedDB.deleteDatabase(dbName);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error ?? new Error(`Failed deleting DB ${dbName}`));
    req.onblocked = () => reject(new Error(`Delete DB blocked: ${dbName}`));
  });
}

export async function listCacheBuckets(maxEntriesPerCache = 50): Promise<CacheBucketInfo[]> {
  if (typeof caches === 'undefined') return [];
  const names = await caches.keys();
  const buckets: CacheBucketInfo[] = [];

  for (const name of names) {
    try {
      const cache = await caches.open(name);
      const requests = await cache.keys();
      const entries: CacheEntryInfo[] = [];
      for (const req of requests.slice(0, maxEntriesPerCache)) {
        const res = await cache.match(req);
        const contentLen = Number(res?.headers.get('content-length') ?? 0);
        entries.push({
          url: req.url,
          method: req.method,
          status: res?.status ?? 0,
          contentType: res?.headers.get('content-type') ?? 'unknown',
          size: Number.isFinite(contentLen) ? contentLen : 0,
        });
      }
      buckets.push({ name, entries });
    } catch {
      buckets.push({ name, entries: [] });
    }
  }

  return buckets;
}

export async function deleteCacheEntry(cacheName: string, url: string): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  const cache = await caches.open(cacheName);
  return cache.delete(url);
}

export async function deleteCacheBucket(cacheName: string): Promise<boolean> {
  if (typeof caches === 'undefined') return false;
  return caches.delete(cacheName);
}
