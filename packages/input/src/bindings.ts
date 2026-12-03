// Action map: action name -> triggers from any device, so one action's key, mouse and touch forms live in one place.
import type { GestureTrigger } from './gestures.ts';

export type KeyTrigger = `key:${string}`;
export type Trigger = GestureTrigger | KeyTrigger | 'wheel';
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

/** action -> KeyboardEvent.code values, for `held()`. */
export function keyCodes(bindings: Bindings): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const [action, triggers] of Object.entries(bindings)) {
    const codes = triggers.filter((t) => t.startsWith('key:')).map((t) => t.slice(4));
    if (codes.length) out.set(action, codes);
  }
  return out;
}
