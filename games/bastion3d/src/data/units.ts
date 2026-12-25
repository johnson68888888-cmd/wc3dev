// Soldier numbers: cost, hp, weapon, training time. Balance changes go here.
import { withKeys } from '@wc3dev/core';
import { t } from '../i18n/t.ts';
import { ARCANE_UNITS } from './arcane-hires.ts';
import { GIANT_WINDUP, MAGMA_ELITE, MOUNTAIN_LORD } from './caldera.ts';
import { COURT_UNITS } from './court-hires.ts';
import type { ArmorType, AtkType } from './damage.ts';
import { unitDef } from './def-shape.ts';
import { THROWER } from './firebearer.ts';
import type { Guest } from './guest.ts';
import { CONTRACTS, HIRE_WINDUP } from './hires.ts';
import { FOREST_GIANTS, STAG } from './lords.ts';
import { PRIEST } from './priest.ts';
import { CREW, SHIELD_GUARD } from './siege.ts';
import { SKY_UNITS } from './sky-hires.ts';
import { VITALS, type Vitals } from './vitals.ts';

export interface UnitDef extends Vitals {
  key: UnitKey;
  name: string;
  gold: number;
  wood: number;
  pop: number;
  /** BuildingKeys of finished buildings that must stand to train it (tech.ts) */
  requires?: readonly string[];
  hp: number;
  range: number;
  /** vision radius, m (vision.ts; × night factor like range) */
  sight: number;
  dmg: number;
  rate: number;
  spd: number;
  bt: number;
  tint: readonly [number, number, number];
  sc: number;
  /** the altar's hero: one at a time, levels, items (data/hero.ts) */
  hero?: boolean;
  /** temporary summoned unit (e.g. frost knight's Ghoul): never trained at buildings, 0 pop, dissolves on death */
  summon?: boolean;
  /** WC3 attack and armor types (data/damage.ts MATRIX) */
  atkType: AtkType;
  armorType: ArmorType;
  /** WC3 armor: damage taken is cut by armor × ARMOR_K / (1 + armor × ARMOR_K) */
  armor?: number;
  /** odds that a shot deals critMul × damage */
  crit?: number;
  critMul?: number;
  /** odds that a zombie's blow misses (area hits such as the boss's slam can't be dodged) */
  evade?: number;
  /** strikes the zombie in reach at once instead of firing a projectile */
  melee?: boolean;
  splash?: number;
  recovery?: number;
  /** awake zombies within this many m (≤ ZOMBIE.solRange) that pick a soldier to chase take this one first */
  taunt?: number;
  /** its blows, skills and body are somebody else's rules (units/guest.ts) */
  guest?: Guest;
  /** WC3 flee: below this share of hp, a soldier on stop walks to the nearest building and rests there */
  flee?: number;
}
/** Armor's damage cut per point (WC3), for soldiers, buildings and zombies alike. */
export const ARMOR_K = 0.06;
/** Armor past `at` points counts `rate` of a point each (one rule for every unit and building). */
export const ARMOR_SOFT = { at: 15, rate: 0.5 } as const;
/** Share of damage that `armor` points let through: 1 / (1 + effective armor × ARMOR_K). */
export function armorShare(armor: number): number {
  const a = armor <= ARMOR_SOFT.at ? armor : ARMOR_SOFT.at + (armor - ARMOR_SOFT.at) * ARMOR_SOFT.rate;
  return 1 / (1 + a * ARMOR_K);
}
/** Trainable soldiers and the hero. rate = seconds per shot, bt = train time s. */
const TABLE = {
  ranger: {
    name: t`游侠`,
    atkType: 'pierce',
    armorType: 'light',
    gold: 40,
    wood: 0,
    pop: 1,
    hp: 120,
    range: 12,
    sight: 16,
    dmg: 10,
    rate: 0.9,
    spd: 3.6,
    bt: 6,
    tint: [1.1, 1.1, 1.1],
    sc: 1.15,
    armor: 1,
    flee: 0.3,
  },
  priest: PRIEST,
  sniper: {
    name: t`狙击手`,
    atkType: 'pierce',
    armorType: 'light',
    gold: 80,
    wood: 20,
    pop: 2,
    requires: ['tower'],
    hp: 90,
    range: 20,
    sight: 22,
    dmg: 45,
    rate: 2.2,
    spd: 3.2,
    bt: 9,
    tint: [1.1, 1.1, 1.1],
    sc: 1.18,
    crit: 0.2,
    critMul: 3,
    flee: 0.3,
  },
  hero: {
    name: t`守夜人`,
    atkType: 'normal',
    armorType: 'hero',
    gold: 0,
    wood: 0,
    pop: 3,
    hp: 500,
    range: 14,
    sight: 18,
    dmg: 26,
    rate: 0.78,
    spd: 4.2,
    bt: 6,
    tint: [1, 1, 1],
    sc: 1.3,
    hero: true,
    armor: 2,
    crit: 0.08,
    critMul: 2,
    evade: 0.05,
  },
  iron: {
    name: t`铸铁守卫`,
    atkType: 'normal',
    armorType: 'hero',
    gold: 0,
    wood: 0,
    pop: 3,
    hp: 720,
    range: 1.6,
    sight: 12,
    dmg: 36,
    rate: 1.15,
    spd: 3.6,
    bt: 6,
    tint: [1, 1, 1],
    sc: 1.35,
    hero: true,
    melee: true,
    armor: 5,
    critMul: 2,
  },
  blademaster: {
    name: t`烈刃剑圣`,
    atkType: 'normal',
    armorType: 'hero',
    gold: 0,
    wood: 0,
    pop: 3,
    hp: 520,
    range: 2.36,
    sight: 15,
    dmg: 28,
    rate: 0.82,
    spd: 4.7,
    bt: 6,
    tint: [1, 1, 1],
    sc: 1.32,
    hero: true,
    melee: true,
    armor: 3,
    crit: 0.15,
    critMul: 2,
    evade: 0.12,
  },
  lichking: {
    name: t`霜誓骑士`,
    atkType: 'normal',
    armorType: 'hero',
    gold: 0,
    wood: 0,
    pop: 3,
    hp: 620,
    range: 2.5,
    sight: 16,
    dmg: 32,
    rate: 1,
    spd: 4,
    bt: 6,
    tint: [1, 1, 1],
    sc: 1.38,
    hero: true,
    melee: true,
    armor: 4,
    crit: 0.1,
    critMul: 2,
  },
  ghoul: {
    name: t`食尸鬼`,
    atkType: 'normal',
    armorType: 'heavy',
    gold: 0,
    wood: 0,
    pop: 0,
    hp: 220,
    range: 1.35,
    sight: 12,
    dmg: 18,
    rate: 0.85,
    spd: 4.5,
    bt: 1,
    tint: [1, 1, 1],
    sc: 0.96,
    summon: true,
    melee: true,
    armor: 3,
  },
  guardsman: SHIELD_GUARD,
  mortar: CREW,
  firebearer: THROWER,
  caldera: MOUNTAIN_LORD,
  colossus: MAGMA_ELITE,
  ...CONTRACTS,
  ...FOREST_GIANTS,
  ...COURT_UNITS,
  ...SKY_UNITS,
  ...ARCANE_UNITS,
} as const satisfies Record<string, Omit<UnitDef, 'key' | keyof Vitals>>;
export type UnitKey = keyof typeof TABLE;
const V: Record<UnitKey, Vitals> = VITALS;
const KEYED = withKeys(TABLE) as Record<UnitKey, Omit<UnitDef, keyof Vitals>> as Record<UnitKey, UnitDef>;
for (const k of Object.keys(KEYED) as UnitKey[]) KEYED[k] = unitDef({ ...KEYED[k], ...V[k] });
export const WINDUP: Partial<Record<UnitKey, number>> = {
  blademaster: 0.398,
  lichking: 0.4667,
  ...GIANT_WINDUP,
  [STAG]: GIANT_WINDUP.caldera,
  'tomb-oak': GIANT_WINDUP.colossus,
  ...HIRE_WINDUP,
};
export const UDEF: Readonly<Record<UnitKey, UnitDef>> = KEYED;
/** Behaviour every soldier shares (body radius, path clearance, melee acquire, guard post, motion feel & shots). */
export const SOLDIER = {
  rad: 0.28,
  firstShot: 0.5,
  searchRings: 11,
  pathClear: 0.3,
  pathProbe: 0.35,
  meleeAcquire: 7,
  leash: 12,
  postTol: 1,
  restHeal: 0.04,
  restUntil: 0.9,
  spacing: 0.7,
  stride: 1.6,
  turn: 10,
  accel: 10,
  pushSpeed: 2.5,
  pushMin: 0.02,
  riseT: 2.2,
  shotY: 1.35,
  arrow: { spd: 34, noise: 1 },
  rangerShot: { spd: 88, arc: 0, noise: 1 },
  sniperShot: { spd: 300, arc: 0, scale: 1.3, noise: 1.5 },
  waypoint: 0.5,
  arrive: 0.15,
  brake: 4,
  creep: 0.5,
  formation: 1.3,
  queueCap: 8,
  stuckT: 1.5,
  stuckFrac: 0.15,
  idleBrake: 0.5,
  aimBrake: 0.6,
  chase: { repath: 2, direct: 24, focusPush: 0.22 },
  aimTol: 0.35,
} as const;
/** Garrison (garrison.ts): reach m, per-soldier bonuses, roof shot range & exit spacing. */
export const GARRISON = {
  perchScale: 0.9,
  reach: 1.5,
  range: 1,
  dmg: 3,
  armor: 0.1,
  shotRange: 3,
  out: 0.8,
  spread: 0.9,
} as const satisfies Record<string, number>;
/** Promotion bonuses stack. Damage and hp are shares of the base; critical odds add. */
export const RANKS = [
  { name: t`老兵`, kills: 10, dmg: 0.1, hp: 0.1, crit: 0.02 },
  { name: t`精锐`, kills: 30, dmg: 0.1, hp: 0.1, crit: 0.03 },
  { name: t`英雄之师`, kills: 60, dmg: 0.15, hp: 0.15, crit: 0.05 },
] as const satisfies readonly { name: string; kills: number; dmg: number; hp: number; crit: number }[];
export const RANK_CRIT_MUL = 2;
