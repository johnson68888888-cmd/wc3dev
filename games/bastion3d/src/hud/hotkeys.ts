// Hotkey hints for the HUD, read from the action map so a rebinding updates every label.
import { keyLabel } from '@wc3dev/input';
import { BDEF, BUILD_ORDER, type BuildingKey } from '../data/buildings.ts';
import { SKILL } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';
import { heroKindDef } from '../game-state.ts';
import { BINDINGS } from '../keymap.ts';

/** Key-cap name of an action's first key ('' when it has none). */
export const hotkey = (action: keyof typeof BINDINGS): string => keyLabel(BINDINGS, action);
export const buildKey = (k: BuildingKey): string =>
  keyLabel(BINDINGS, 'build', (BUILD_ORDER as readonly BuildingKey[]).indexOf(k));
/** Key of the nth unit a building trains. */
export const trainKey = (n: number): string => keyLabel(BINDINGS, 'train', n);
/** Key of hero skill n (the hero kind's skills order). */
export const skillHotkey = (n: number): string => keyLabel(BINDINGS, 'skill', n);
/** Key of carried item slot n. */
export const itemKey = (n: number): string => keyLabel(BINDINGS, 'item', n);
/** Key of control group n (0-based). */
export const groupKey = (n: number): string => keyLabel(BINDINGS, 'group', n);
/** The build keys, as '1–0、[': the digit row as a range, keys past it listed (fixed keys). */
const buildKeys = [
  `${buildKey(BUILD_ORDER[0])}–${buildKey(BUILD_ORDER[9])}`,
  ...BUILD_ORDER.slice(10).map(buildKey),
].join('、');
/** Range of the group keys, as '1–9'. */
const groupKeys = `${groupKey(0)}–${groupKey(BINDINGS.group.length - 1)}`;
/** How to build from the keyboard, as 'B 然后 1–7 建造'. */
export const buildHelp = (): string => `${hotkey('buildMenu')} 然后 ${buildKeys} 建造`;
/** Control group keys: store, add, recall, jump. */
const groupHelp = [
  `Shift+${groupKeys} 加入编队`,
  `${keyLabel(BINDINGS, 'groupSet', 0)}–${groupKey(BINDINGS.group.length - 1)} 重设编队`,
  `${groupKeys} 选中编队`,
  '连按两下 镜头跳过去',
].join(' · ');

/** Command card order buttons, in card order (WC3: move, stop, hold, attack, patrol). */
export const ORDER_KEYS = [
  ['move', '移动'],
  ['stop', '停止'],
  ['hold', '保持'],
  ['attack', '攻击'],
  ['patrol', '巡逻'],
] as const satisfies readonly (readonly [keyof typeof BINDINGS, string])[];
const COMMANDS = [
  ['repair', '修理'],
  ['upgrade', '升级'],
  ['demolish', '拆除'],
] as const satisfies readonly (readonly [keyof typeof BINDINGS, string])[];
const GAME_KEYS = [
  ['callWave', '提前来袭'],
  ['pause', '暂停'],
  ['msgLog', '消息记录'],
  ['speedUp', '加速'],
  ['speedDown', '减速'],
  ['quickSave', '存档'],
  ['quickLoad', '读档'],
] as const satisfies readonly (readonly [keyof typeof BINDINGS, string])[];
const list = (keys: readonly (readonly [keyof typeof BINDINGS, string])[]): string =>
  keys.map(([a, name]) => `${hotkey(a)} ${name}`).join(' · ');

/** The pan keys, as '↑←↓→'. */
const pan = (): string => (['camUp', 'camLeft', 'camDown', 'camRight'] as const).map((a) => hotkey(a)).join('');
/** Menu key help for the camera: pan, zoom, rotate, home, focus on the selected soldiers. */
export const cameraHelpLines = (): string[] => [
  `${pan()} / 屏幕边缘 平移`,
  '滚轮缩放',
  `${hotkey('camRotLeft')}/${hotkey('camRotRight')} 旋转`,
  `${hotkey('home')} 跳到最近警报（无则回指挥中心）`,
  `${hotkey('focusSelection')} 镜头对准选中的单位（Shift+${hotkey('focusSelection')} 或连按两下：持续跟随，手动平移结束）`,
  `${keyLabel(BINDINGS, 'camRecall', 0)}–${keyLabel(BINDINGS, 'camRecall', 3)} 镜头书签（Shift+ 存储）`,
];
export const cameraHelp = (): string => cameraHelpLines().join(' · ');

/** Menu key help for commands: build, cancel, groups, repair … load. */
export const commandHelpLines = (): string[] => [
  `${buildHelp()} · 右键 / ${hotkey('cancel')} 取消`,
  groupHelp,
  `士兵：${list(ORDER_KEYS)} · ${hotkey('subgroup')} 切换子组（多种单位时，指令卡 / 技能键跟随高亮的一类，命令仍给全体；Ctrl+点击 只选一类）`,
  `${hotkey('selectHero')} 选中英雄（连按两下 镜头跳过去）`,
  `${hotkey('selectArmy')} / ${keyLabel(BINDINGS, 'selectArmy', 1)} 全部士兵 · ${hotkey('selectIdle')} 下一个闲置士兵`,
  list(COMMANDS),
  `兵营：${BDEF.barracks.trains.map((k, i) => `${trainKey(i)} ${UDEF[k].name}`).join(' ')}`,
  `英雄：${heroKindDef()
    .skills.map((k, i) => `${skillHotkey(i)} ${SKILL[k].name}`)
    .join(' ')}（Shift+ 或右键按钮：自动施放）· ${hotkey('learnMenu')} 学习技能 / 天赋`,
  list(GAME_KEYS),
];
export const commandHelp = (): string => commandHelpLines().join(' · ');
