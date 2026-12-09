// Action map: action name -> triggers from any device, so one action's key, mouse and touch forms live in one place.
import type { Trigger } from './triggers.ts';

export type Bindings = Readonly<Record<string, readonly Trigger[]>>;

/** trigger -> actions bound to it, in table order. */
export function indexBindings(bindings: Bindings): Map<Trigger, string[]> {
  const out = new Map<Trigger, string[]>();
  for (const [action, triggers] of Object.entries(bindings)) {
    for (const t of triggers) {
      const list = out.get(t);
      if (list) list.push(action);
      else out.set(t, [action]);
    }
  }
  return out;
}

/** action -> KeyboardEvent.code values, for `held()` (Ctrl+ keys are presses only, never held). */
export function keyCodes(bindings: Bindings): Map<string, readonly string[]> {
  const out = new Map<string, readonly string[]>();
  for (const [action, triggers] of Object.entries(bindings)) {
    const codes = triggers.filter((t) => t.startsWith('key:') && !t.startsWith('key:Ctrl+')).map((t) => t.slice(4));
    if (codes.length) out.set(action, Object.freeze(codes));
  }
  return out;
}

/** Bound key codes numbered densely, so pressed state is a Uint8Array and held() never hashes a code string. */
export interface KeySlots {
  /** KeyboardEvent.code -> slot (event path only). */
  readonly slot: ReadonlyMap<string, number>;
  /** action -> slots of its codes. */
  readonly byAction: ReadonlyMap<string, readonly number[]>;
  /** Pressed flag per slot. */
  readonly down: Uint8Array;
}

export function keySlots(codes: ReadonlyMap<string, readonly string[]>): KeySlots {
  const slot = new Map<string, number>();
  const byAction = new Map<string, readonly number[]>();
  for (const [action, list] of codes) {
    const slots = list.map((c) => {
      const n = slot.get(c) ?? slot.size;
      slot.set(c, n);
      return n;
    });
    byAction.set(action, Object.freeze(slots));
  }
  return { slot, byAction, down: new Uint8Array(slot.size) };
}

const KEY_NAMES: Readonly<Record<string, string>> = {
  Escape: 'Esc',
  Delete: 'Del',
  Backspace: '⌫',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Backquote: '~',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Equal: '+',
  Minus: '-',
  Period: '.',
  Comma: ',',
  Slash: '/',
  Quote: "'",
  ShiftLeft: 'Shift',
  ShiftRight: 'Shift',
};

/** Short key-cap name of a KeyboardEvent.code: 'KeyR' → 'R', 'Digit3' → '3', 'Escape' → 'Esc',
 *  'Ctrl+Digit1' → 'Ctrl+1'. */
export function keyName(code: string): string {
  if (code.startsWith('Ctrl+')) return `Ctrl+${keyName(code.slice(5))}`;
  if (code.startsWith('Key') || code.startsWith('Digit')) return code.replace(/^(Key|Digit)/, '');
  if (/^Numpad\d$/.test(code)) return `Num${code.slice(6)}`;
  return KEY_NAMES[code] ?? code;
}

/** Key-cap name of the nth key bound to `action` (for hotkey hints), or '' when it has none. */
export function keyLabel(bindings: Bindings, action: string, nth = 0): string {
  const keys = bindings[action]?.filter((t) => t.startsWith('key:')) ?? [];
  const t = keys[nth];
  return t ? keyName(t.slice(4)) : '';
}
