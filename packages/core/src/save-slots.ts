// Named, versioned save slots in one IndexedDB object store; structured clone keeps typed arrays, so no encoding.

/** Never rejects: storage can be unavailable (sandboxed iframes such as published artifacts, private windows), and a
 *  game then plays on without saves. */
export interface SaveSlots<T> {
  /** false when the save could not be stored */
  put(slot: string, save: T): Promise<boolean>;
  /** The save in `slot`; undefined when there is none, it is from another save version, or storage is unavailable. */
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

/**
 * Save slots in the IndexedDB database `name` (one per game); opened per call, so nothing stays open. Saves carry
 * their format `v`: one written before the game bumped `version` reads as absent, so no "continue" is offered for it.
 */
export function createSaveSlots<T extends { v: number }>(name: string, version: number): SaveSlots<T> {
  async function run<R>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
    const db = await openDb(name);
    const { promise, resolve, reject } = Promise.withResolvers<R>();
    const req = op(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    return promise.finally(() => db.close());
  }
  return {
    put: (slot, save) =>
      run('readwrite', (s) => s.put(save, slot)).then(
        () => true,
        () => false,
      ),
    get: (slot) =>
      run('readonly', (s) => s.get(slot) as IDBRequest<T | undefined>).then(
        (save) => (save?.v === version ? save : undefined),
        () => undefined,
      ),
    remove: (slot) => run('readwrite', (s) => s.delete(slot)).catch(() => {}),
  };
}
