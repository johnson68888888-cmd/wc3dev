// Settings menu choices: graphics presets, health bar modes, HUD scales, camera speeds, volume buses, key slots.
import type { SfxBus } from '@wc3dev/sfx';
import { t } from '../i18n/t.ts';
import { BINDING_DEFAULTS } from './bindings.ts';
import { HERO_KINDS, HEROES } from './hero.ts';
import { SKILL } from './skills.ts';

/** Graphics presets: a fixed render scale and DETAIL level (data/view.ts), or adaptive (`auto`, no step). A preset
 *  holds the best quality-ladder step at least as cheap as its step (packages/render `pinStep`). */
export const GFX = [
  { key: 'auto', name: t`自动` },
  { key: 'ultra', name: t`极致`, step: { ratio: 2, detail: 0 } },
  { key: 'high', name: t`高`, step: { ratio: 1, detail: 0 } },
  { key: 'mid', name: t`中`, step: { ratio: 0.85, detail: 1 } },
  { key: 'low', name: t`低`, step: { ratio: 0.6, detail: 2 } },
] as const satisfies readonly { key: string; name: string; step?: { ratio: number; detail: number } }[];
export type GfxKey = (typeof GFX)[number]['key'];

/** Health bars over units: hurt ones only (recently hit zombies, damaged soldiers / buildings), all, or the hero's.
 *  Selected buildings show theirs in every mode. */
export const HP_BARS = [
  { key: 'hurt', name: t`受伤才显示` },
  { key: 'always', name: t`总是显示` },
  { key: 'hero', name: t`只显示英雄` },
] as const satisfies readonly { key: string; name: string }[];
export type HpBarKey = (typeof HP_BARS)[number]['key'];

/** Rain / snow particle density (view only): share of the fall's particles drawn; fog, wet ground and sound stay. */
export const WEATHER_DENSITY = [
  { key: 0, name: t`关` },
  { key: 0.35, name: t`少` },
  { key: 0.7, name: t`中` },
  { key: 1, name: t`多` },
] as const satisfies readonly { key: number; name: string }[];
export type WeatherDensity = (typeof WEATHER_DENSITY)[number]['key'];

/** HUD scale (CSS `zoom` on #hud via `--ui-scale`), 1 by default. */
export const UI_SCALES = [
  { key: 0.8, name: '80%' },
  { key: 1, name: '100%' },
  { key: 1.25, name: '125%' },
  { key: 1.5, name: '150%' },
] as const satisfies readonly { key: number; name: string }[];
export type UiScale = (typeof UI_SCALES)[number]['key'];

/** Camera sensitivity: multiplies key / edge pan speed and the wheel zoom step (data/view.ts CAMERA.pan, .wheel). */
export const CAM_SPEEDS = [
  { key: 0.5, name: '0.5×' },
  { key: 0.75, name: '0.75×' },
  { key: 1, name: '1×' },
  { key: 1.5, name: '1.5×' },
  { key: 2, name: '2×' },
] as const satisfies readonly { key: number; name: string }[];
export type CamSpeed = (typeof CAM_SPEEDS)[number]['key'];
/** Window mouse sensitivity: scales the locked virtual cursor (pointer-lock.ts) and unlocked middle-drag rotation. */
export const MOUSE_SENS = [
  { key: 0.5, name: '0.5×' },
  { key: 0.75, name: '0.75×' },
  { key: 1, name: '1×' },
  { key: 1.5, name: '1.5×' },
  { key: 2, name: '2×' },
] as const satisfies readonly { key: number; name: string }[];
export type MouseSens = (typeof MOUSE_SENS)[number]['key'];

/** Game speeds the player picks (sim steps per real step interval; the sim itself is unchanged), and the cap on
 *  steps run in one frame: a slow device at 3× falls behind in game time instead of spiralling. */
export const GAME_SPEEDS = [0.5, 1, 2, 3] as const;
export const FULL_SPEEDS = [...GAME_SPEEDS, 5] as const;
export const WATCH = {
  shot: 6,
  frameMs: 4,
  // Roughly one real second at 5x. Allow for one fractional step and two messages in flight.
  windowSteps: 100,
  minProgress: 0.95,
  fast: FULL_SPEEDS[4],
  normal: GAME_SPEEDS[3],
  priority: { wave: 1, camp: 2, alert: 3, ultimate: 4 },
} as const;
export const MAX_FRAME_STEPS = 8;
/** Switch once per live match. Count only whole simulation steps against the CPU budget. */
export const BATTLE_THREAD = {
  attackers: 3000,
  soldiers: 320,
  budgetMs: 4,
  pressure: 10,
  timeoutMs: 15000,
  // At most 30 simulated seconds. In a dense siege refresh earlier to limit recovery CPU work.
  checkpointSeconds: 30,
  checkpointWorkMs: 180,
  checkpointMinSteps: 10,
} as const;

/** Volume sliders: sfx bus, the pref that keeps it, label; 0–100 % in `VOLUME_STEP` steps. */
export const VOLUMES = [
  { bus: 'master', pref: 'volMaster', name: t`总音量`, tip: t`调节全部游戏音量` },
  { bus: 'fx', pref: 'volFx', name: t`音效`, tip: t`射击、技能、建造与警报音效` },
  { bus: 'ambient', pref: 'volAmbient', name: t`环境`, tip: t`风声、鸟鸣、虫鸣与雨雪环境声` },
  { bus: 'music', pref: 'volMusic', name: t`音乐`, tip: t`背景音乐音量` },
] as const satisfies readonly { bus: SfxBus; pref: string; name: string; tip: string }[];
export const VOLUME_STEP = 0.05;

type Action = keyof typeof BINDING_DEFAULTS;
/** Every hero kind's skill on hotkey slot n, as '穿刺箭 / 震地'. */
const slotNames = (n: number): string => HERO_KINDS.map((k) => SKILL[HEROES[k].skills[n]].name).join(' / ');
export type KeyGroup = 'unit' | 'hero' | 'build' | 'sys';
export const KEY_GROUPS: readonly { key: KeyGroup; name: string }[] = [
  { key: 'unit', name: t`单位与战斗` },
  { key: 'hero', name: t`英雄技能与物品` },
  { key: 'build', name: t`建筑与生产` },
  { key: 'sys', name: t`镜头与系统` },
];
/** Keys the player can rebind: the nth key of an action, grouped for structured settings layout. Every other key in
 *  the action map (digits, Esc, Shift, Ctrl+digits, Backspace) is fixed, and modifier / system keys are never bound. */
export const KEY_SLOTS: readonly KeySlot[] = [
  { action: 'move', n: 0, group: 'unit', name: t`移动` },
  { action: 'attack', n: 0, group: 'unit', name: t`攻击` },
  { action: 'stop', n: 0, group: 'unit', name: t`停止` },
  { action: 'hold', n: 0, group: 'unit', name: t`保持` },
  { action: 'patrol', n: 0, group: 'unit', name: t`巡逻` },
  { action: 'ctl', n: 0, group: 'unit', name: t`接管 / 交还` },
  { action: 'ctlAll', n: 0, group: 'unit', name: t`全部交还` },
  { action: 'subgroup', n: 0, group: 'unit', name: t`切换子组` },
  { action: 'selectHero', n: 0, group: 'unit', name: t`选中英雄` },
  { action: 'selectArmy', n: 0, group: 'unit', name: t`全部士兵` },
  { action: 'selectIdle', n: 0, group: 'unit', name: t`闲置士兵` },
  ...BINDING_DEFAULTS.skill.map((_, n) => ({
    action: 'skill' as const,
    n,
    group: 'hero' as const,
    name: slotNames(n),
  })),
  { action: 'learnMenu', n: 0, group: 'hero', name: t`按住加技能点` },
  { action: 'pickArea', n: 0, group: 'unit', name: t`英雄拾取周围装备` },
  ...BINDING_DEFAULTS.item.map((_, n) => ({
    action: 'item' as const,
    n,
    group: 'hero' as const,
    name: t`消耗品 ${n + 1}`,
  })),
  { action: 'buildMenu', n: 0, group: 'build', name: t`建造菜单` },
  { action: 'repair', n: 0, group: 'build', name: t`修理` },
  { action: 'upgrade', n: 0, group: 'build', name: t`升级` },
  { action: 'demolish', n: 0, group: 'build', name: t`拆除` },
  { action: 'train', n: 0, group: 'build', name: t`训练兵种 1` },
  { action: 'train', n: 1, group: 'build', name: t`训练兵种 2` },
  { action: 'train', n: 2, group: 'build', name: t`训练兵种 3` },
  { action: 'train', n: 3, group: 'build', name: t`训练兵种 4` },
  { action: 'camUp', n: 0, group: 'sys', name: t`镜头上移` },
  { action: 'camDown', n: 0, group: 'sys', name: t`镜头下移` },
  { action: 'camLeft', n: 0, group: 'sys', name: t`镜头左移` },
  { action: 'camRight', n: 0, group: 'sys', name: t`镜头右移` },
  { action: 'camRotLeft', n: 0, group: 'sys', name: t`镜头左转` },
  { action: 'camRotRight', n: 0, group: 'sys', name: t`镜头右转` },
  { action: 'spectate', n: 0, group: 'sys', name: t`观战镜头` },
  { action: 'home', n: 0, group: 'sys', name: t`警报 / 回基地` },
  { action: 'focusSelection', n: 0, group: 'sys', name: t`镜头聚焦选中` },
  { action: 'callWave', n: 0, group: 'sys', name: t`提前来袭` },
  { action: 'pause', n: 0, group: 'sys', name: t`暂停` },
  { action: 'msgLog', n: 0, group: 'sys', name: t`消息记录` },
  { action: 'speedUp', n: 0, group: 'sys', name: t`加快速度` },
  { action: 'speedDown', n: 0, group: 'sys', name: t`减慢速度` },
  { action: 'quickSave', n: 0, group: 'sys', name: t`快速存档` },
  { action: 'quickLoad', n: 0, group: 'sys', name: t`快速读档` },
];
export interface KeySlot {
  action: Action;
  n: number;
  group: KeyGroup;
  name: string;
}
/** Keys that never take a binding: modifiers, Esc (cancels a rebind), Enter (buttons), Win / ⌘. A slot may still keep a
 *  never-key as its own default (msgLog on Enter). */
export const KEY_NEVER = [
  'ShiftLeft',
  'ShiftRight',
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'MetaLeft',
  'MetaRight',
  'Escape',
  'Enter',
  'CapsLock',
  'ContextMenu',
] as const;
