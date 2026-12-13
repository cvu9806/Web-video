// IndexedDB nhỏ gọn: 'kv' cho dữ liệu JSON, 'media' cho ảnh/giọng đọc (Blob)
const DB_NAME = 'web-video-studio';
let dbPromise: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('kv');
        req.result.createObjectStore('media');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const r = fn(t.objectStore(store));
    r.onsuccess = () => resolve(r.result as T);
    r.onerror = () => reject(r.error);
  });
}

export const kvGet = <T>(key: string) => tx<T | undefined>('kv', 'readonly', (s) => s.get(key));
export const kvSet = (key: string, value: unknown) => tx('kv', 'readwrite', (s) => s.put(value, key));
export const mediaGet = (id: string) => tx<Blob | undefined>('media', 'readonly', (s) => s.get(id));
export const mediaPut = (id: string, blob: Blob) => tx('media', 'readwrite', (s) => s.put(blob, id));
export const mediaDel = (id: string) => tx('media', 'readwrite', (s) => s.delete(id));
