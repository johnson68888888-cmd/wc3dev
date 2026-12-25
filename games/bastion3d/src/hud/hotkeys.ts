// Hotkey hints for the HUD, read from the action map so a rebinding updates every label.
import { keyLabel } from '@wc3dev/input';
import { t } from '../i18n/t.ts';
import { BINDINGS, bindingLabel } from '../input/keymap.ts';

/** Key-cap name of an action's first key ('' when it has none). */
export const hotkey = (action: keyof typeof BINDINGS): string => bindingLabel(action);
export const buildKey = (slot: number): string => keyLabel(BINDINGS, 'build', slot);
/** Key of the nth unit a building trains. */
/** The key cap of the nth train key, '' past the last one (or n < 0: not keyed). */
export const trainKey = (n: number): string =>
  n >= 0 && n < BINDINGS.train.length ? keyLabel(BINDINGS, 'train', n).replace('Shift+Key', 'Shift+') : '';
/** Key of hero skill n (the hero kind's skills order). */
export const skillHotkey = (n: number): string => keyLabel(BINDINGS, 'skill', n);
/** Key of carried item slot n. */
export const itemKey = (n: number): string => keyLabel(BINDINGS, 'item', n);
/** Key of control group n (0-based). */
export const groupKey = (n: number): string => keyLabel(BINDINGS, 'group', n);
/** The build keys, as '1–0、[': the digit row as a range, keys past it listed (fixed keys). */
export const buildKeys = [
  `${buildKey(0)}–${buildKey(9)}`,
  ...BINDINGS.build.slice(10).map((_, i) => buildKey(i + 10)),
].join(t`、`);
/** Command card order buttons, in card order (WC3: move, stop, hold, attack, patrol). */
export const ORDER_KEYS = [
  ['move', t`移动`],
  ['stop', t`停止`],
  ['hold', t`保持`],
  ['attack', t`攻击`],
  ['patrol', t`巡逻`],
] as const satisfies readonly (readonly [keyof typeof BINDINGS, string])[];
