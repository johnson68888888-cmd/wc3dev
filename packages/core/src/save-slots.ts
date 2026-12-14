// Named, versioned save slots in one IndexedDB object store; structured clone keeps typed arrays, so no encoding.

/** Why a slot read or write failed: no storage at all (sandboxed iframes such as published artifacts, private
 *  windows), storage full, nothing in the slot, a save of another format version, a save that does not parse, or
 *  another error (`detail` says what the storage reported). */
export type SaveProblem = 'unavailable' | 'full' | 'none' | 'version' | 'broken' | 'error';
export interface SaveFault {
  problem: SaveProblem;
  detail: string;
}

/** Never rejects: a game plays on without saves, and the faults say why to the player. */
export interface SaveSlots<T> {
  /** null when stored, else why not */
  put(slot: string, save: T): Promise<SaveFault | null>;
  /** The save in `slot`, or why there is none. */
  read(slot: string): Promise<{ save: T } | SaveFault>;
  /** The save in `slot`; undefined for any fault (`read` says which). */
  get(slot: string): Promise<T | undefined>;
  remove(slot: string): Promise<void>;
}

/** The fault for an error a storage call threw or rejected with (a DOMException, or a desktop shell's message). */
export function saveFault(err: unknown): SaveFault {
  const name = err instanceof DOMException ? err.name : '';
  if (name === 'QuotaExceededError') return { problem: 'full', detail: err instanceof Error ? err.message : '' };
  if (name === 'SecurityError' || name === 'InvalidStateError') return { problem: 'unavailable', detail: name };
  const detail = err instanceof Error ? err.message : typeof err === 'string' ? err : String(err);
  return { problem: 'error', detail };
}

/** `read` in terms of `get`'s answer: the save, or the fault. */
export const savedOr = async <T>(r: Promise<{ save: T } | SaveFault>): Promise<T | undefined> => {
  const got = await r;
  return 'save' in got ? got.save : undefined;
};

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
 * Save slots in the IndexedDB database `name` (one per game); caches the open handle to avoid repeated open/close
 * stalls across slot reads and writes, and clears the cache if the connection closes or errors. Saves carry their
 * format `v`: one written before the game bumped `version` reads as absent, so no "continue" is offered for it.
 */
export function createSaveSlots<T extends { v: number }>(name: string, version: number): SaveSlots<T> {
  let dbPromise: Promise<IDBDatabase> | null = null;
  function getDb(): Promise<IDBDatabase> {
    if (!dbPromise) {
      dbPromise = openDb(name)
        .then((db) => {
          const drop = (): void => {
            dbPromise = null;
          };
          db.onclose = drop;
          db.onversionchange = () => {
            db.close();
            drop();
          };
          return db;
        })
        .catch((err) => {
          dbPromise = null;
          throw err;
        });
    }
    return dbPromise;
  }
  async function run<R>(mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
    const db = await getDb();
    const { promise, resolve, reject } = Promise.withResolvers<R>();
    const tx = db.transaction(STORE, mode);
    const req = op(tx.objectStore(STORE));
    // settle on the transaction, not the request: a write can still abort after its request succeeded (quota)
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error ?? req.error);
    return promise;
  }
  const read = (slot: string): Promise<{ save: T } | SaveFault> =>
    run('readonly', (s) => s.get(slot) as IDBRequest<T | undefined>).then((save) => {
      if (save === undefined) return { problem: 'none', detail: '' };
      return save.v === version ? { save } : { problem: 'version', detail: `v${save.v}` };
    }, saveFault);
  return {
    put: (slot, save) =>
      run('readwrite', (s) => s.put(save, slot)).then(
        () => null,
        // an aborted transaction without an error is the browser refusing the write (quota)
        (err: unknown) => (err ? saveFault(err) : { problem: 'full', detail: '' }),
      ),
    read,
    get: (slot) => savedOr(read(slot)),
    remove: (slot) => run('readwrite', (s) => s.delete(slot)).catch(() => {}),
  };
}
