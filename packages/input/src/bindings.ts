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
export function keyCodes(bindings: Bindings): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const [action, triggers] of Object.entries(bindings)) {
    const codes = triggers.filter((t) => t.startsWith('key:') && !t.startsWith('key:Ctrl+')).map((t) => t.slice(4));
    if (codes.length) out.set(action, codes);
  }
  return out;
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
