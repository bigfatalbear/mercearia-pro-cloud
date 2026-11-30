/** BEARTEC COMERCIO PRO CLOUD · cache offline (IndexedDB: mercearia_pro_cloud_db) · 2dfce9de-de4b-57ae-a291-a170c20195cd */
import type { Category, Product, PublicStore } from './types';

const DB_NAME = 'mercearia_pro_cloud_db';
const DB_VERSION = 1;
const STORE = 'catalog';

export interface CachedCatalog {
  slug: string;
  store: PublicStore;
  products: Product[];
  categories: Category[];
  savedAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE, { keyPath: 'slug' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Falha ao abrir IndexedDB.'));
  });
}

function tx<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return openDb().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        const request = run(transaction.objectStore(STORE));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error ?? new Error('Falha no IndexedDB.'));
        transaction.oncomplete = () => db.close();
      }),
  );
}

export function saveCatalog(catalog: CachedCatalog): Promise<void> {
  return tx('readwrite', (store) => store.put(catalog) as unknown as IDBRequest<void>);
}

export function loadCatalog(slug: string): Promise<CachedCatalog | undefined> {
  return tx('readonly', (store) => store.get(slug) as IDBRequest<CachedCatalog | undefined>);
}

export function clearCatalog(slug: string): Promise<void> {
  return tx('readwrite', (store) => store.delete(slug) as unknown as IDBRequest<void>);
}
