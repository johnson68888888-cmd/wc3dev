// Named save slots in one IndexedDB object store; structured clone keeps typed arrays, so saves need no encoding.

/** Every call rejects where storage is unavailable (sandboxed iframes such as published artifacts, private windows):
 *  callers handle it (bastion3d session.ts). */
export interface SaveSlots<T> {
  put(slot: string, save: T): Promise<void>;
  /** The save in `slot`, or undefined when there is none. */
  get(slot: string): Promise<T | undefined>;
  remove(slot: string): Promise<void>;
}

const STORE = 'saves';

function openDb(name: string): Promise<IDBDatabase> {
  const { promise, resolve, reject } = Promise.withResolvers<IDBDatabase>();
  const req = indexedDB.open(name, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE);
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
  return promise;
}

/** Save slots in the IndexedDB database `name` (one per game); opened per call, so nothing stays open. */
export function createSaveSlots<T>(name: string): SaveSlots<T> {
  async function run<R>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
    const db = await openDb(name);
    const { promise, resolve, reject } = Promise.withResolvers<R>();
    const req = op(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    return promise.finally(() => db.close());
  }
  return {
    put: async (slot, save) => void (await run('readwrite', (s) => s.put(save, slot))),
    get: (slot) => run('readonly', (s) => s.get(slot) as IDBRequest<T | undefined>),
    remove: (slot) => run('readwrite', (s) => s.delete(slot)),
  };
}
