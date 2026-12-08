// Status effects: timed effects the sim puts on zombies or the hero (store: status.ts), and the lasting auras
// soldiers stand in (derived each frame, never stored). The HUD shows them as an icon row.
import { FATIGUE } from './fatigue.ts';
import { LEGEND } from './legend.ts';
import { MORALE } from './morale.ts';
import { SKILL } from './skills.ts';
import { SMOKE_CHOKE } from './smoke-choke.ts';
import { COLD } from './weather-sim.ts';
import { WOUNDED } from './wounded.ts';

/** zombie: a packed column pair on Z; hero: G.hero.st; soldier: derived from where the soldier stands. */
type On = 'zombie' | 'hero' | 'soldier';
/** max: the longer of the running and the new time wins (and sets the sweep's full time); set: the new one wins. */
type Stack = 'max' | 'set';
/** When it runs down within a step: awake (as an awake zombie steps; not while `hold` runs), early (with the hero's
 *  skills, before zombies step) or late (at the end of the step). */
type Tick = 'awake' | 'early' | 'late';

interface StatusDef {
  name: string;
  tip: string;
  /** a hud IconName (hud/status-row.tsx checks it) */
  icon: string;
  on: On;
  stack?: Stack;
  tick?: Tick;
  hold?: string;
}

/** Burning zombies (fire rain / flare ground sets it, `dur` s): `dps` of `atk` damage in hits every `tick` s; each
 *  burning zombie lights each not-burning neighbour within `radius` m with odds `spread` per s. Ground below `douse`
 *  m (shallows; `rainDouse` while it rains: the low ground floods) puts it out. Each burn tick it also lights one of
 *  the standing trees in the 3x3 cells around it, each tried with odds `treeLight` (× the weather's fireSpread). */
export const BURN = {
  dps: 12,
  dur: 4,
  tick: 0.5,
  atk: 'magic',
  radius: 1.2,
  spread: 0.3,
  treeLight: 0.1,
  /** Heat a burning zombie adds to a flammable building beside it per burn tick, × flammable × weather fireHeat. */
  bldHeat: 0.25,
  /** Odds per BURN.tick that a not-burning zombie standing on a burning free ground cell catches fire. */
  walk: 0.5,
  douse: -0.6,
  rainDouse: -0.15,
} as const;

const pct = (k: number): string => `${Math.round((1 - k) * 100)}%`;

/** Zombie rows first, in Z column order; a `hold` names an earlier row. */
export const STATUS = {
  stun: { name: '眩晕', tip: '无法移动和攻击', icon: 'status:stun', on: 'zombie', stack: 'max', tick: 'awake' },
  slow: {
    name: '减速',
    tip: `移动速度降低 ${pct(SKILL.flare.slow)}（眩晕时不计时）`,
    icon: 'status:slow',
    on: 'zombie',
    stack: 'max',
    tick: 'awake',
    hold: 'stun',
  },
  burn: {
    name: '燃烧',
    tip: `每秒受到 ${BURN.dps} 点魔法伤害，并点燃身边 ${BURN.radius} 米内的僵尸（踏入积水熄灭）`,
    icon: 'status:burn',
    on: 'zombie',
    stack: 'max',
    tick: 'awake',
  },
  ward: {
    name: '黎明庇护',
    tip: `受到的伤害降低 ${pct(LEGEND.dawnplate.take)}`,
    icon: 'leg:dawnplate',
    on: 'hero',
    stack: 'set',
    tick: 'late',
  },
  bulwark: { name: '盾墙', tip: '受到的伤害降低', icon: 'bulwark', on: 'hero', stack: 'set', tick: 'early' },
  unbowed: { name: '不屈', tip: '不受伤害', icon: 'unbowed', on: 'hero', stack: 'set', tick: 'early' },
  aura: { name: '光环', tip: '射击间隔缩短（英雄光环内）', icon: 'aura', on: 'soldier' },
  shaken: {
    name: '士气动摇',
    tip: `${MORALE.r} 米内醒着的僵尸至少 ${MORALE.minZombies} 只且超过友军 ${MORALE.ratio} 倍，射击伤害降低 ${pct(MORALE.dmg)}`,
    icon: 'status:stun',
    on: 'soldier',
  },
  cold: {
    name: '寒冷',
    tip: `雪地或雪天的夜里，行走速度降低 ${pct(COLD.spd)}（靠近点亮的建筑或火堆 ${COLD.warmR} 米内可取暖）`,
    icon: 'status:slow',
    on: 'soldier',
  },
  tired: {
    name: '疲劳',
    tip: `连续射击积累疲劳，射击伤害最多降低 ${pct(1 - FATIGUE.max)}（停火后缓慢恢复）`,
    icon: 'status:slow',
    on: 'soldier',
  },
  wounded: {
    name: '负伤',
    tip: `生命低于 ${Math.round(WOUNDED.below * 100)}% 时，行走速度降低 ${pct(WOUNDED.spd)}`,
    icon: 'status:stun',
    on: 'soldier',
  },
  choke: {
    name: '呛烟',
    tip: `站在烟雾里每秒受到 ${SMOKE_CHOKE.dps} 点伤害（离开烟雾即停止）`,
    icon: 'status:burn',
    on: 'soldier',
  },
  guard: { name: '坚壁', tip: '护甲提高（坚壁套装，英雄附近）', icon: 'set:wall:2', on: 'soldier' },
} as const satisfies Record<string, StatusDef>;

export type StatusKey = keyof typeof STATUS;
type KeysOn<O extends On> = { [K in StatusKey]: (typeof STATUS)[K]['on'] extends O ? K : never }[StatusKey];
export type ZStatusKey = KeysOn<'zombie'>;
export type HeroStatusKey = KeysOn<'hero'>;

export const STATUS_KEYS = Object.keys(STATUS) as StatusKey[];
const keysOn = <K extends StatusKey>(on: On): K[] => STATUS_KEYS.filter((k) => STATUS[k].on === on) as K[];
export const Z_STATUS = keysOn<ZStatusKey>('zombie');
export const HERO_STATUS = keysOn<HeroStatusKey>('hero');
