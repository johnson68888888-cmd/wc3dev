// Hotkey hints for the HUD, read from the action map so a rebinding updates every label.
import { keyLabel } from '@wc3dev/input';
import { BINDINGS } from '../data/bindings.ts';
import { BUILD_ORDER, type BuildingKey } from '../data/buildings.ts';
import { TRAIN_ORDER, UDEF, type UnitKey } from '../data/units.ts';

/** Key-cap name of an action's first key ('' when it has none). */
export const hotkey = (action: keyof typeof BINDINGS): string => keyLabel(BINDINGS, action);
export const buildKey = (k: BuildingKey): string =>
  keyLabel(BINDINGS, 'build', (BUILD_ORDER as readonly BuildingKey[]).indexOf(k));
export const trainKey = (k: UnitKey): string => keyLabel(BINDINGS, 'train', TRAIN_ORDER.indexOf(k));
/** Range of the build keys, as '1–7'. */
export const buildKeys = `${buildKey(BUILD_ORDER[0])}–${buildKey(BUILD_ORDER[BUILD_ORDER.length - 1])}`;

const COMMANDS = [
  ['repair', '修理'],
  ['upgrade', '升级'],
  ['demolish', '拆除'],
] as const satisfies readonly (readonly [keyof typeof BINDINGS, string])[];
const GAME_KEYS = [
  ['callWave', '提前来袭'],
  ['pause', '暂停'],
  ['quickSave', '存档'],
  ['quickLoad', '读档'],
] as const satisfies readonly (readonly [keyof typeof BINDINGS, string])[];
const list = (keys: readonly (readonly [keyof typeof BINDINGS, string])[]): string =>
  keys.map(([a, name]) => `${hotkey(a)} ${name}`).join(' · ');

/** Menu key help for commands: build, cancel, repair … load. */
export const commandHelp = [
  `${buildKeys} 建造 · 右键 / ${hotkey('cancel')} 取消`,
  list(COMMANDS),
  `兵营：${TRAIN_ORDER.map((k) => `${trainKey(k)} ${UDEF[k].name}`).join(' ')}`,
  list(GAME_KEYS),
].join(' · ');
