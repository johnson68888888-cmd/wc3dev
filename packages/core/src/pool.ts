// Object pool: reuse short-lived objects instead of allocating in hot paths.

export interface Pool<T> {
  get(): T;
  release(item: T): void;
  /** Objects currently out of the pool. */
  readonly used: number;
}

export function createPool<T>(make: () => T, reset: (item: T) => void = () => {}): Pool<T> {
  const free: T[] = [];
  let used = 0;
  return {
    get() {
      used++;
      return free.pop() ?? make();
    },
    release(item) {
      reset(item);
      free.push(item);
      used--;
    },
    get used() {
      return used;
    },
  };
}
