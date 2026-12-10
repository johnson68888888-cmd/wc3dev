// Soldier numbers: cost, hp, weapon, training time. Balance changes go here.
import { withKeys } from '@wc3dev/core';
import type { ArmorType, AtkType } from './damage.ts';
import { unitDef } from './def-shape.ts';

export interface UnitDef {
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
  /** awake zombies within this many m (≤ ZOMBIE.solRange) that pick a soldier to chase take this one first */
  taunt?: number;
  /** WC3 flee: below this share of hp, a soldier on stop walks to the nearest building and rests there */
  flee?: number;
}
/** Armor's damage cut per point (WC3), for soldiers and zombies alike. */
export const ARMOR_K = 0.06;
/** Trainable soldiers and the hero. rate = seconds per shot, bt = train time s. */
const TABLE = {
  ranger: {
    name: '游侠',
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
  sniper: {
    name: '狙击手',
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
    name: '守夜人',
    atkType: 'normal',
    armorType: 'hero',
    gold: 140,
    wood: 40,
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
    name: '铸铁守卫',
    atkType: 'normal',
    armorType: 'hero',
    gold: 140,
    wood: 40,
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
    name: '烈刃剑圣',
    atkType: 'normal',
    armorType: 'hero',
    gold: 140,
    wood: 40,
    pop: 3,
    hp: 580,
    range: 1.8,
    sight: 15,
    dmg: 34,
    rate: 0.72,
    spd: 4.8,
    bt: 6,
    tint: [1.35, 0.72, 0.55],
    sc: 1.32,
    hero: true,
    melee: true,
    armor: 3,
    crit: 0.2,
    critMul: 2.5,
    evade: 0.15,
  },
  guardsman: {
    name: '盾卫',
    atkType: 'normal',
    armorType: 'heavy',
    gold: 70,
    wood: 20,
    pop: 1,
    hp: 360,
    range: 1.5,
    sight: 12,
    dmg: 12,
    rate: 1.1,
    spd: 3.4,
    bt: 9,
    tint: [0.8, 0.95, 1.2],
    sc: 1.1,
    melee: true,
    taunt: 6,
    armor: 4,
  },
  firebearer: {
    name: '纵火兵',
    atkType: 'magic',
    armorType: 'light',
    gold: 60,
    wood: 30,
    pop: 1,
    hp: 110,
    range: 9,
    sight: 13,
    dmg: 6,
    rate: 2.4,
    spd: 3.5,
    bt: 8,
    tint: [1.15, 0.95, 0.85],
    sc: 1,
    flee: 0.3,
  },
} as const satisfies Record<string, Omit<UnitDef, 'key'>>;
export type UnitKey = keyof typeof TABLE;
const KEYED: Record<UnitKey, UnitDef> = withKeys(TABLE);
for (const k of Object.keys(KEYED) as UnitKey[]) KEYED[k] = unitDef(KEYED[k]);
export const UDEF: Readonly<Record<UnitKey, UnitDef>> = KEYED;
/** Behaviour every soldier shares. */
export const SOLDIER = {
  /** body radius (walls, zombie bodies), m */
  rad: 0.28,
  /** a new soldier's first shot is ready within 0..firstShot s */
  firstShot: 0.5,
  /** a soldier on a blocked cell, or ordered to a cell it cannot reach, takes the nearest free cell of its region
   *  within this many rings */
  searchRings: 11,
  /** a smoothed path keeps this clearance from blocked cells, checked every pathProbe m along each shortcut */
  pathClear: 0.3,
  pathProbe: 0.35,
  /** a melee soldier on an order that walks, or on stop at its post, goes after zombies within this many m, not just
   *  in reach */
  meleeAcquire: 7,
  /** a soldier on stop drops a chase this many m from its post; a stop / hold soldier with no target walks back to
   *  its post once it is over postTol m away */
  leash: 12,
  postTol: 1,
  /** a fleeing soldier rests by the building, healing restHeal × its full hp per s, until restUntil × full hp */
  restHeal: 0.04,
  restUntil: 0.9,
  /** soldiers push each other apart to this centre distance, m */
  spacing: 0.7,
  /** m per walk cycle (animation) */
  stride: 1.6,
  /** motion feel, per s: turn rate, velocity catch-up, and the most crowding can shove a soldier (m/s) */
  turn: 10,
  accel: 10,
  pushSpeed: 2.5,
  /** crowding may always shove this far per step, m (so a packed crowd still untangles) */
  pushMin: 0.02,
  /** an infected body rises as a walker after this many s */
  riseT: 2.2,
  /** shots leave from this height, m; projectile speed m/s (sniper: flat arc, bigger tracer) */
  shotY: 1.35,
  /** shots leave this far ahead of the soldier, the sniper's muzzle flash shows this far ahead, m */
  muzzle: 0.4,
  flashAhead: 0.7,
  arrow: { spd: 45, noise: 1 },
  sniperShot: { spd: 70, arc: 0.3, scale: 1.3, noise: 1.5 },
  /** a path point counts as reached within waypoint m (the last one within arrive m); closing in, speed is capped
   * at brake × distance + creep m/s */
  waypoint: 0.5,
  arrive: 0.15,
  brake: 4,
  creep: 0.5,
  /** formation spacing of a move order, m */
  formation: 1.3,
  /** most orders a soldier keeps queued (Shift) behind its current one; more are dropped */
  queueCap: 8,
  /** re-path to the order goal after this many s of barely moving (under stuckFrac of full speed) */
  stuckT: 1.5,
  stuckFrac: 0.15,
  /** share of velocity kept each step while standing idle / while aiming */
  idleBrake: 0.5,
  aimBrake: 0.6,
  /** attacking one zombie, a soldier re-paths toward it once it moved this many m from the path's end */
  chaseRepath: 2,
  /** fire only once facing the target within this many radians */
  aimTol: 0.35,
} as const;
/** Garrison (garrison.ts): soldiers ordered into a building with `garrison` slots leave the map, strengthen it and
 *  shoot from it; they come out on unload or when it falls. */
export const GARRISON = {
  /** a soldier walking in enters once within reach m of the footprint's edge */
  reach: 1.5,
  /** per soldier inside: the building's weapon range + range m and damage + dmg; damage it takes − armor share */
  range: 1,
  dmg: 3,
  armor: 0.1,
  /** a soldier inside shoots its own weapon with range + shotRange m, from shotY m up */
  shotRange: 3,
  shotY: 5,
  /** soldiers coming out stand out m in front of the footprint, spread m apart */
  out: 0.8,
  spread: 0.9,
} as const satisfies Record<string, number>;
/** Soldier ranks (soldier-rank.ts): reaching `kills` zombies killed promotes a soldier one step; each step adds its
 *  bonuses to the ones before. dmg / hp are shares of the base; crit is added odds (RANK_CRIT_MUL where a kind has no
 *  critMul). */
export const RANKS = [
  { name: '老兵', kills: 10, dmg: 0.1, hp: 0.1, crit: 0.02 },
  { name: '精锐', kills: 30, dmg: 0.1, hp: 0.1, crit: 0.03 },
  { name: '英雄之师', kills: 60, dmg: 0.15, hp: 0.15, crit: 0.05 },
] as const satisfies readonly { name: string; kills: number; dmg: number; hp: number; crit: number }[];
export const RANK_CRIT_MUL = 2;
