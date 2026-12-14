// Live action map: the default bindings with the player's rebound keys (prefs), rebinding with swaps, reset.
import type { Trigger } from '@wc3dev/input';
import { PREFS, setPref, slotId } from '../app/prefs.ts';
import { BINDING_DEFAULTS } from '../data/bindings.ts';
import { KEY_NEVER, KEY_SLOTS, type KeySlot } from '../data/settings.ts';

type Action = keyof typeof BINDING_DEFAULTS;
/** The action map in force (camera.ts input, hotkey hints); rebinding changes it in place. */
export const BINDINGS: { [A in Action]: Trigger[] } = copyDefaults();

function copyDefaults(): { [A in Action]: Trigger[] } {
  const out = {} as { [A in Action]: Trigger[] };
  for (const a of Object.keys(BINDING_DEFAULTS) as Action[]) out[a] = [...BINDING_DEFAULTS[a]];
  return out;
}

/** Index in the action's trigger list of the slot's key (its nth plain key). */
function keyIndex(s: KeySlot): number {
  let n = -1;
  return BINDINGS[s.action].findIndex((t) => t.startsWith('key:') && !t.startsWith('key:Ctrl+') && ++n === s.n);
}

/** KeyboardEvent.code bound to a slot now. */
export function slotCode(s: KeySlot): string {
  return BINDINGS[s.action][keyIndex(s)].slice(4);
}

function setSlot(s: KeySlot, code: string): void {
  BINDINGS[s.action][keyIndex(s)] = `key:${code}`;
}

const isSlotKey = (a: Action, i: number): boolean => KEY_SLOTS.some((s) => s.action === a && keyIndex(s) === i);

/** Who holds `code`: a slot, 'fixed' (a key that cannot be rebound or taken), or null when it is free. */
export function keyOwner(code: string, s?: KeySlot): KeySlot | 'fixed' | null {
  if (keyFixed(code, s)) return 'fixed';
  return KEY_SLOTS.find((s) => slotCode(s) === code) ?? null;
}

/** A key no slot may take: modifiers and system keys, or one bound outside the slots (digits, Esc, Backspace…). */
function keyFixed(code: string, s?: KeySlot): boolean {
  if ((KEY_NEVER as readonly string[]).includes(code) && !(s && defaultCode(s) === code)) return true;
  for (const a of Object.keys(BINDINGS) as Action[])
    if (BINDINGS[a].some((t, i) => t === `key:${code}` && !isSlotKey(a, i))) return true;
  return false;
}

/** Binds `code` to slot `s`. A slot already holding it takes s's old key (swap) and is returned; a fixed key is
 *  refused ('fixed'). Stores the changed keys in prefs. */
export function rebindKey(s: KeySlot, code: string): KeySlot | 'fixed' | null {
  const owner = keyOwner(code, s);
  if (owner === 'fixed') return 'fixed';
  if (owner === s) return null;
  if (owner && keyFixed(slotCode(s), owner)) return 'fixed';
  if (owner) setSlot(owner, slotCode(s));
  setSlot(s, code);
  storeKeys();
  return owner;
}

export function resetKeys(): void {
  for (const s of KEY_SLOTS) setSlot(s, defaultCode(s));
  storeKeys();
}

function defaultCode(s: KeySlot): string {
  let n = -1;
  const t = BINDING_DEFAULTS[s.action].find((k) => k.startsWith('key:') && !k.startsWith('key:Ctrl+') && ++n === s.n);
  return (t ?? '').slice(4);
}

function storeKeys(): void {
  const keys: Record<string, string> = {};
  for (const s of KEY_SLOTS) if (slotCode(s) !== defaultCode(s)) keys[slotId(s)] = slotCode(s);
  setPref('keys', keys);
}

/** Applies stored keys (prefs); if together they clash (a key twice, or a fixed key) every slot keeps its default. */
export function applyKeys(keys: Readonly<Record<string, string>>): void {
  const codes = KEY_SLOTS.map((s) => keys[slotId(s)] ?? defaultCode(s));
  const clash = new Set(codes).size < codes.length || codes.some((c, i) => keyFixed(c, KEY_SLOTS[i]));
  if (clash) return;
  for (const [i, s] of KEY_SLOTS.entries()) setSlot(s, codes[i]);
}
applyKeys(PREFS.keys);
