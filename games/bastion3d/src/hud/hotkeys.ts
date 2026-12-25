// Hotkey hints for the HUD, read from the action map so a rebinding updates every label.
import { keyLabel } from '@wc3dev/input';
import { ARCANE_TROOPS } from '../data/arcane-hires.ts';
import { BDEF } from '../data/buildings.ts';
import { COURT_TROOPS } from '../data/court-hires.ts';
import { DWARVES, HIRES, WARDENS } from '../data/frontier.ts';
import { SKILL } from '../data/skills.ts';
import { SKY_TROOPS } from '../data/sky-hires.ts';
import { UDEF } from '../data/units.ts';
import { t } from '../i18n/t.ts';
import { BINDINGS, bindingLabel } from '../input/keymap.ts';
import { heroKindDef } from '../sim/game-state.ts';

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
/** Range of the group keys, as '1–9'. */
const groupKeys = `${groupKey(0)}–${groupKey(BINDINGS.group.length - 1)}`;
/** How to build from the keyboard, as 'B 然后 1–7 建造'. */
const buildHelp = (): string => t`${hotkey('buildMenu')} 然后 ${buildKeys} 建造`;
/** Control group keys: store, add, recall, jump. */
const groupHelp = [
  t`Shift+${groupKeys} 加入编队`,
  t`${keyLabel(BINDINGS, 'groupSet', 0)}–${groupKey(BINDINGS.group.length - 1)} 重设编队`,
  t`${groupKeys} 选中编队`,
  t`连按两下 镜头跳过去`,
].join(' · ');

/** Command card order buttons, in card order (WC3: move, stop, hold, attack, patrol). */
export const ORDER_KEYS = [
  ['move', t`移动`],
  ['stop', t`停止`],
  ['hold', t`保持`],
  ['attack', t`攻击`],
  ['patrol', t`巡逻`],
] as const satisfies readonly (readonly [keyof typeof BINDINGS, string])[];
const COMMANDS = [
  ['repair', t`修理`],
  ['upgrade', t`升级`],
  ['demolish', t`拆除`],
] as const satisfies readonly (readonly [keyof typeof BINDINGS, string])[];
const GAME_KEYS = [
  ['callWave', t`提前来袭`],
  ['pause', t`暂停`],
  ['msgLog', t`消息记录`],
  ['speedUp', t`加速`],
  ['speedDown', t`减速`],
  ['quickSave', t`存档`],
  ['quickLoad', t`读档`],
] as const satisfies readonly (readonly [keyof typeof BINDINGS, string])[];
const list = (keys: readonly (readonly [keyof typeof BINDINGS, string])[]): string =>
  keys.map(([a, name]) => `${hotkey(a)} ${name}`).join(' · ');

/** The pan keys, as '↑←↓→'. */
const pan = (): string => (['camUp', 'camLeft', 'camDown', 'camRight'] as const).map((a) => hotkey(a)).join('');
/** Menu key help for the camera: pan, zoom, rotate, home, focus on the selected soldiers. */
export const cameraHelpLines = (): string[] => [
  t`${pan()} / 屏幕边缘 平移`,
  t`滚轮缩放`,
  t`${hotkey('camRotLeft')}/${hotkey('camRotRight')} 旋转`,
  t`${hotkey('home')} 跳到最近警报（无则回指挥中心）`,
  t`${hotkey('focusSelection')} 镜头对准选中的单位（Shift+${hotkey('focusSelection')} 或连按两下：持续跟随，手动平移结束）`,
  t`${keyLabel(BINDINGS, 'camRecall', 0)}–${keyLabel(BINDINGS, 'camRecall', 3)} 镜头书签（Shift+ 存储）`,
];

const contractKeys = (keys: readonly (typeof HIRES)[number][]) =>
  keys.map((k) => `${trainKey(HIRES.indexOf(k))} ${UDEF[k].name}`).join(' ');
const campHelp = (): string => {
  const all = [DWARVES, WARDENS, COURT_TROOPS, SKY_TROOPS, ARCANE_TROOPS].map((k) => contractKeys(k));
  const [dwarves, wardens, court, forge, arcane] = all;
  return t`雇佣兵营 · 矮人：${dwarves} · 守林人营地：${wardens} · 潮汐神殿：${court} · 三联机兵巢：${forge} · 星律学院：${arcane}`;
};
/** Menu key help for commands: build, cancel, groups, repair … load. */
export const commandHelpLines = (): string[] => [
  t`${buildHelp()} · 右键 / ${hotkey('cancel')} 取消`,
  groupHelp,
  t`士兵：${list(ORDER_KEYS)} · ${hotkey('subgroup')} 切换子组（多种单位时，指令卡 / 技能键跟随高亮的一类，命令仍给全体；Ctrl+点击 只选一类）`,
  t`${hotkey('selectHero')} 选中英雄（连按两下 镜头跳过去）`,
  t`${hotkey('selectArmy')} / ${keyLabel(BINDINGS, 'selectArmy', 1)} 全部士兵 · ${hotkey('selectIdle')} 下一个闲置士兵`,
  list(COMMANDS),
  t`兵营：${BDEF.barracks.trains.map((k, i) => `${trainKey(i)} ${UDEF[k].name}`).join(' ')}`,
  campHelp(),
  t`首领祭坛：${BDEF.lordAltar.trains.map((k, i) => `${trainKey(i)} ${UDEF[k].name}`).join(' ')}`,
  t`英雄：${heroKindDef()
    .skills.map((k, i) => `${skillHotkey(i)} ${SKILL[k].name}`)
    .join(' ')}（Shift+ 或右键按钮：自动施放）· 按住 ${hotkey('learnMenu')} 加技能点 · 底排选天赋`,
  list(GAME_KEYS),
];
