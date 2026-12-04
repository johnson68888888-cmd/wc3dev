// One IndexedDB object store for saves; structured clone keeps the typed arrays, so no encoding step.
import type { Save } from './save.ts';

const DB = 'bastion3d';
const STORE = 'saves';

function openDb(): Promise<IDBDatabase> {
  const { promise, resolve, reject } = Promise.withResolvers<IDBDatabase>();
  const req = indexedDB.open(DB, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE);
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
  return promise;
}

async function run<T>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  const { promise, resolve, reject } = Promise.withResolvers<T>();
  const req = op(db.transaction(STORE, mode).objectStore(STORE));
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
  return promise.finally(() => db.close());
}

export const storeSave = (slot: string, save: Save): Promise<IDBValidKey> => run('readwrite', (s) => s.put(save, slot));
export const readSave = (slot: string): Promise<Save | undefined> => run('readonly', (s) => s.get(slot));
