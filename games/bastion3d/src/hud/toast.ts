// Toast queue under the top bar: at most HUD.toastMax visible, identical text merges into a x2 counter, each lives by
// its severity's ttl on the real-time clock (a paused game still expires them). The log (state.ts) keeps the history.
import { signal } from '@preact/signals';
import { HUD } from '../data/view.ts';

/** `until`: performance.now() ms when it starts fading; gone `HUD.toastFadeMs` later. */
export interface Toast {
  id: number;
  text: string;
  cls: string;
  count: number;
  until: number;
}

export const ttlMs = (cls: string): number => HUD.toastTtlMs[cls as keyof typeof HUD.toastTtlMs] ?? HUD.toastTtlMs.info;

/** The toasts still alive at `now` (the same array when none expired). */
export function pruneToasts(list: readonly Toast[], now: number): readonly Toast[] {
  const alive = list.filter((t) => now < t.until + HUD.toastFadeMs);
  return alive.length === list.length ? list : alive;
}

export const isFading = (t: Toast, now: number): boolean => now >= t.until;

/** `list` plus `text`: merged into an identical live toast (count + 1, ttl restarts), else appended, oldest dropped
 *  beyond HUD.toastMax. */
export function addToast(list: readonly Toast[], text: string, cls: string, now: number, id: number): readonly Toast[] {
  const live = pruneToasts(list, now);
  const until = now + ttlMs(cls);
  const same = live.find((t) => t.text === text);
  if (same) return live.map((t) => (t === same ? { ...t, cls, count: t.count + 1, until } : t));
  return [...live, { id, text, cls, count: 1, until }].slice(-HUD.toastMax);
}

/** Ms until the list next changes (a toast starts fading or goes), or -1 when empty. */
export function nextChangeMs(list: readonly Toast[], now: number): number {
  let best = -1;
  for (const t of list) {
    const at = (now < t.until ? t.until : t.until + HUD.toastFadeMs) - now;
    if (best < 0 || at < best) best = at;
  }
  return best;
}

export const toasts = signal<readonly Toast[]>([]);
let nextId = 0;
let timer: ReturnType<typeof setTimeout> | undefined;

function settle(): void {
  clearTimeout(timer);
  timer = undefined;
  const now = performance.now();
  // a fresh array each time, so the view re-renders to pick up the fading state
  toasts.value = [...pruneToasts(toasts.value, now)];
  const wait = nextChangeMs(toasts.value, now);
  if (wait >= 0) timer = setTimeout(settle, wait + 1);
}

/** Shows `text` as a toast; cls '' | 'good' | 'warn' | 'bad'. */
export function toast(text: string, cls = ''): void {
  toasts.value = addToast(toasts.value, text, cls, performance.now(), nextId++);
  settle();
}

export function toastClear(): void {
  toasts.value = [];
  settle();
}
