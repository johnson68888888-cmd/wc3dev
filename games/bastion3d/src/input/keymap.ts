// Live action map: the default bindings with the player's rebound keys (prefs), rebinding with swaps, reset.
import { keyLabel, type Trigger } from '@wc3dev/input';
import { PREFS, setPref, slotId } from '../app/prefs.ts';
import { BINDING_DEFAULTS } from '../data/bindings.ts';
import { KEY_NEVER, KEY_SLOTS, type KeySlot } from '../data/settings.ts';

type Action = keyof typeof BINDING_DEFAULTS;
/** The action map in force (camera.ts input, hotkey hints); rebinding changes it in place. */
export const BINDINGS: { [A in Action]: Trigger[] } = copyDefaults();

const pairs = { ctlAll: 'ctl', spectate: 'home' } as const;
type ShiftAction = keyof typeof pairs;
const shifted = (a: Action): a is ShiftAction => Object.hasOwn(pairs, a);
const baseCode = (a: ShiftAction): string => BINDINGS[a][0].slice('key:Shift+'.length);
const modifiers = Object.keys(pairs) as ShiftAction[];

/** The input package supplies Shift on the gesture. Keep the two chords distinct in settings. */
export function gameBindings(): typeof BINDINGS {
  // One keydown per physical key even when the barracks uses both plain and shifted slots.
  const train = [...new Set(BINDINGS.train.map((k) => k.replace('key:Shift+', 'key:') as Trigger))];
  return { ...BINDINGS, train, ctlAll: [`key:${baseCode('ctlAll')}`], spectate: [`key:${baseCode('spectate')}`] };
}

export function trainIndex(trigger: Trigger, shift: boolean): number {
  const key = shift ? trigger.replace('key:', 'key:Shift+') : trigger;
  return BINDINGS.train.indexOf(key as Trigger);
}

export function bindingLabel(action: Action, n = 0): string {
  return shifted(action) ? `Shift+${keyLabel(gameBindings(), action)}` : keyLabel(BINDINGS, action, n);
}

const chord = (s: KeySlot, code: string): string => (shifted(s.action) ? `Shift+${code}` : code);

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
  if (shifted(s.action)) {
    const plain = keyOwner(code);
    if (plain && (plain === 'fixed' || plain.action !== pairs[s.action])) return 'fixed';
  } else if (modifiers.some((m) => baseCode(m) === code && pairs[m] !== s.action)) return 'fixed';
  const key = chord(s, code);
  const owner = keyOwner(key, s);
  if (owner === 'fixed') return 'fixed';
  if (owner === s) return null;
  if (owner && modifiers.some((m) => baseCode(m) === slotCode(s) && pairs[m] === s.action)) return 'fixed';
  if (owner && keyFixed(slotCode(s), owner)) return 'fixed';
  if (owner) setSlot(owner, slotCode(s));
  setSlot(s, key);
  storeKeys();
  return owner;
}

export function resetKeys(): void {
  for (const s of KEY_SLOTS) setSlot(s, defaultCode(s));
  storeKeys();
}

/** True when slot `s` currently holds its factory default key. */
export function isKeyDefault(s: KeySlot): boolean {
  return slotCode(s) === defaultCode(s);
}

/** Factory default display label for slot `s` (e.g. 'A', 'Shift+J'). */
export function defaultLabel(s: KeySlot): string {
  const plain = defaultCode(s).replace(/^Shift\+/, '');
  const label = keyLabel({ k: [`key:${plain}` as Trigger] }, 'k');
  return shifted(s.action) ? `Shift+${label}` : label;
}

/** Restores a single slot to its factory default key (swapping with any current holder). */
export function resetKey(s: KeySlot): KeySlot | 'fixed' | null {
  if (isKeyDefault(s)) return null;
  return rebindKey(s, defaultCode(s).replace(/^Shift\+/, ''));
}

function defaultCode(s: KeySlot): string {
  let n = -1;
  const t = BINDING_DEFAULTS[s.action].find((k) => k.startsWith('key:') && !k.startsWith('key:Ctrl+') && ++n === s.n);
  return (t ?? '').slice(4);
}

function storeKeys(): void {
  const keys: Record<string, string> = {};
  for (const s of KEY_SLOTS) if (slotCode(s) !== defaultCode(s)) keys[slotId(s)] = slotCode(s).replace(/^Shift\+/, '');
  setPref('keys', keys);
}

/** J was free before the deputy controls. Preserve a previous assignment and use its vacated key for the pair. */
function keepPreviousKey(codes: string[], keys: Readonly<Record<string, string>>): void {
  const a = KEY_SLOTS.findIndex((s) => s.action === 'ctl');
  const b = KEY_SLOTS.findIndex((s) => s.action === 'ctlAll');
  if (keys[slotId(KEY_SLOTS[a])] || keys[slotId(KEY_SLOTS[b])]) return;
  if (!codes.some((code, i) => i !== a && code === codes[a])) return;
  const free = [...KEY_SLOTS.map(defaultCode), 'Comma', 'Slash'].find((c) => !codes.includes(c) && !keyFixed(c));
  if (!free) return;
  codes[a] = free;
  codes[b] = chord(KEY_SLOTS[b], free);
}

/** Applies stored keys (prefs); if together they clash (a key twice, or a fixed key) every slot keeps its default. */
export function applyKeys(keys: Readonly<Record<string, string>>): void {
  const codes = KEY_SLOTS.map((s) => (keys[slotId(s)] ? chord(s, keys[slotId(s)]) : defaultCode(s)));
  keepPreviousKey(codes, keys);
  const clash = new Set(codes).size < codes.length || codes.some((c, i) => keyFixed(c, KEY_SLOTS[i]));
  if (clash) return;
  for (const m of modifiers) {
    const base = codes[KEY_SLOTS.findIndex((s) => s.action === m)].slice('Shift+'.length);
    if (keyFixed(base) || codes.some((c, i) => c === base && KEY_SLOTS[i].action !== pairs[m])) return;
  }
  for (const [i, s] of KEY_SLOTS.entries()) setSlot(s, codes[i]);
}
applyKeys(PREFS.keys);
