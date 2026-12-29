const DB_NAME = 'morality-machine-db';
const STORE_NAME = 'records';
const DB_VERSION = 1;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable'));
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Could not open IndexedDB'));
  });
}

export async function dbGet<T>(key: string): Promise<T | undefined> {
  try {
    const db = await openDatabase();
    return await new Promise<T | undefined>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const request = transaction.objectStore(STORE_NAME).get(key);
      request.onsuccess = () => {
        const result = request.result as T | undefined;
        if (result !== undefined) return resolve(result);
        const fallback = localStorage.getItem(`mm:${key}`);
        resolve(fallback ? JSON.parse(fallback) as T : undefined);
      };
      request.onerror = () => reject(request.error);
      transaction.oncomplete = () => db.close();
    });
  } catch {
    const value = localStorage.getItem(`mm:${key}`);
    return value ? JSON.parse(value) as T : undefined;
  }
}

export async function dbSet<T>(key: string, value: T): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).put(value, key);
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onerror = () => reject(transaction.error);
    });
  } catch {
    localStorage.setItem(`mm:${key}`, JSON.stringify(value));
  }
}

export async function dbClear(): Promise<void> {
  Object.keys(localStorage).filter((key) => key.startsWith('mm:')).forEach((key) => localStorage.removeItem(key));
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      transaction.objectStore(STORE_NAME).clear();
      transaction.oncomplete = () => { db.close(); resolve(); };
      transaction.onerror = () => reject(transaction.error);
    });
  } catch {
    Object.keys(localStorage).filter((key) => key.startsWith('mm:')).forEach((key) => localStorage.removeItem(key));
  }
}
