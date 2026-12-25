// Zombie type numbers: hp, speed, damage, attack period, size. Balance changes go here.
import { t } from '../i18n/t.ts';
import type { ArmorType, AtkType } from './damage.ts';
import { FATHER } from './father.ts';
import { WILD_RANK, WILDLIFE, wildKind } from './frontier.ts';
import { GUARD_ZRANK, guardOf } from './hall-posts.ts';
import { LORD_RANK, lordOf, statsOf } from './lords.ts';

export interface ZombieType {
  name: string;
  hp: number;
  /** m/s */
  spd: number;
  dmg: number;
  bdmg: number;
  atk: number;
  /** body radius, m */
  rad: number;
  /** m per walk cycle (animation) */
  stride: number;
  /** where hits splash, m above the ground at scale 1 */
  hitY: number;
  /** random scale range */
  sc: readonly [number, number];
  /** skin tint, RGB factors on the zombie's random shade */
  tint: readonly [number, number, number];
  /** random tint shift per zombie, RGB, times a 0..1 roll (absent: no roll) */
  tintVary?: readonly [number, number, number];
  /** WC3 attack and armor types (data/damage.ts MATRIX) */
  atkType: AtkType;
  armorType: ArmorType;
  /** WC3 armor against every hit (ARMOR_K in data/units.ts) */
  armor?: number;
  /** odds that a single-target shot misses (splash and hero skills always land) */
  evade?: number;
}
/** ZT index of each zombie type. */
export const ZTYPE = { walker: 0, runner: 1, fat: 2, boss: 3 } as const;
/** Z.rank values: a plain zombie, a night elite, a champion, a camp's leader, a bursting bloater (data/bloat.ts),
 *  a wall-breaking ram (data/ram.ts) or the hive hero (data/father.ts). */
export const ZRANK = {
  none: 0,
  elite: 1,
  champion: 2,
  leader: 3,
  bloat: 4,
  ram: 5,
  father: 6,
  breaker: 7,
  spitter: 8,
  witch: 9,
  caldera: LORD_RANK.caldera,
  ...WILD_RANK,
  stag: LORD_RANK.stag,
  ...GUARD_ZRANK,
} as const;
export const fieldRank = (rank: number): boolean => !!statsOf(rank) || wildKind(rank) !== undefined;
export const SPITTER = {
  name: t`腐液喷吐者`,
  hp: 90,
  spd: 1.6,
  dmg: 14,
  atk: 2,
  range: 10,
  max: 40,
  from: 5,
  share: 0.04,
  think: 0.5,
  stains: 80,
  flight: { spd: 15, arc: 2.4, sound: false },
} as const;
/** Shared by walkers and the boss: greyish skin rolling toward green. */
const PALE = { tint: [0.95, 1, 0.95], tintVary: [0.075, 0.05, -0.075] } as const;
/** Zombie types by ZTYPE index. hp / dmg per hit, bdmg vs buildings, atk = attack period s. */
export const ZT = [
  {
    name: t`行尸`,
    atkType: 'normal',
    armorType: 'heavy',
    hp: 40,
    spd: 1.7,
    dmg: 8,
    bdmg: 8,
    atk: 1.3,
    rad: 0.34,
    stride: 1.7,
    hitY: 1.2,
    sc: [1.02, 1.26],
    ...PALE,
  },
  {
    name: t`疾尸`,
    atkType: 'normal',
    armorType: 'light',
    hp: 25,
    spd: 4.6,
    dmg: 5,
    bdmg: 5,
    atk: 0.8,
    rad: 0.32,
    stride: 2.7,
    hitY: 1.2,
    sc: [0.98, 1.12],
    tint: [1.15, 0.92, 0.9],
    evade: 0.15,
  },
  {
    name: t`胖尸`,
    atkType: 'siege',
    armorType: 'heavy',
    hp: 320,
    spd: 1.2,
    dmg: 45,
    bdmg: 45,
    atk: 2.0,
    rad: 0.78,
    stride: 1.7,
    hitY: 1.2,
    sc: [1.05, 1.22],
    tint: [1.05, 1.1, 0.85],
    armor: 3,
  },
  {
    name: t`尸王`,
    atkType: 'chaos',
    armorType: 'heavy',
    hp: 8000,
    spd: 1.6,
    dmg: 150,
    bdmg: 240,
    atk: 2.4,
    rad: 1.6,
    stride: 2.6,
    hitY: 3.55,
    sc: [1, 1],
    armor: 4,
    ...PALE,
  },
] as const satisfies readonly ZombieType[];

/** Zombie behaviour: dormant waking, re-targeting, corpse time. */
export const ZOMBIE = {
  stragglers: 12,
  /** a new zombie first thinks within 0..firstThink s; its shade (tint brightness) rolls in shadeMin..shadeMax */
  firstThink: 0.3,
  shadeMin: 0.95,
  shadeMax: 1.4,
  /** dormant: look around every think..2·think s; wake when the horde's flow distance < wakeFlow or a soldier
   * is within wakeSoldier m */
  think: 0.5,
  wakeFlow: 14,
  wakeSoldier: 11,
  /** a waking zombie alarms sleepers within alarmR m; they follow after alarmMin..alarmMin+alarmRand s */
  alarmR: 8,
  alarmMin: 0.25,
  alarmRand: 1.2,
  /** a shot or impact wakes dormant zombies within noiseR m × its loudness (a shot's `noise`, a hero skill's
   *  noiseSkill), after the alarm delay above */
  noiseR: 12,
  noiseSkill: 1.8,
  /** a splash landing (ballista bolt) */
  noiseImpact: 1.25,
  /** active: pick the nearest soldier within solRange m every retarget..2·retarget s */
  retarget: 0.25,
  solRange: 7,
  /** shooters rank a dormant zombie as if dormantFar × its distance + dormantAdd m away, so awake ones go first */
  dormantFar: 1.3,
  dormantAdd: 2,
  /** corpses stay this many s (the boss: bossCorpseT) */
  corpseT: 3.4,
  bossCorpseT: 6,
  /** melee: a soldier within body radius + reachSoldier m, a building cell within body radius + reachBuilding m */
  reachSoldier: 0.75,
  reachBuilding: 0.3,
  /** chasing a soldier past an obstacle: with less than this many m left to slide sideways, the zombie is stuck */
  slideMin: 0.5,
  /** a blow lands at this fraction of each attack cycle (the animation's impact frame); share of velocity kept each
   * step while attacking */
  hitAt: 0.55,
  atkBrake: 0.5,
  /** motion feel, per s: turn rate toward an attack target / along the walk, velocity catch-up, and the most the
   * crowd can shove a zombie (m/s) */
  aimTurn: 8,
  walkTurn: 6,
  /** slower than this (m/s), a walking zombie keeps its facing */
  turnMinSpd: 0.2,
  accel: 7,
  pushSpeed: 3,
  /** crowding may always shove this far per step, m (so a packed crowd still untangles) */
  pushMin: 0.02,
  /** a zombie walking into blocked ground for this many s squeezes through: only its centre must stay on free
   * cells, so a fat zombie shoved off the wide passages can't wedge between two trees for good; it keeps squeezing
   * for squeezeFor s of free walking */
  squeezeAfter: 3,
  squeezeFor: 1.5,
} as const satisfies Record<string, number>;
/** Secondary damage only hits other hostile units. */
export const RANK_BURST = {
  silk: { speed: 14, range: 6.25, radius: 1.55, share: 0.35 },
  seal: { range: 7, radius: 2.35, share: 0.38 },
} as const;
/** Spell range is measured from the caster to the victim or the nearest face of its building. */
export function siegeRange(rank: number): number {
  if (rank === ZRANK.champion) return RANK_BURST.seal.range;
  if (rank === ZRANK.leader) return RANK_BURST.silk.range;
  return rank === ZRANK.father ? FATHER.range : 0;
}
/** Only physical contact scales with the rig. */
export function guardReach(rank: number, scale: number, rad: number): number {
  const wild = wildKind(rank);
  if (wild) return WILDLIFE[wild].range;
  // the guards of a hall strike by their house's rules (units/guest.ts), never by the crowd's
  if (guardOf(rank)) return -15;
  if (lordOf(rank)) return lordOf(rank)?.range ?? 0;
  if (rank === ZRANK.witch) return 6;
  if (rank === ZRANK.spitter) return SPITTER.range + 0.000002;
  const range = siegeRange(rank);
  if (range) return range;
  if (rank === ZRANK.elite) return 1.64 * scale + 0.32;
  return rad + ZOMBIE.reachSoldier;
}
/** Give ranked attacks a full windup. Bias past the tick boundary to cover float32 timer rounding. */
export function guardOffset(rank: number, variation: number): number {
  if (rank === ZRANK.father || fieldRank(rank)) return 0;
  if (rank === ZRANK.elite || rank === ZRANK.leader || rank === ZRANK.ram) return 0.05001;
  if (rank === ZRANK.champion) return 0.15001;
  return variation;
}
/** Attack and roar clocks match boss-poses.ts. */
export const BOSS_DEF = {
  /** seconds: attack and roar length, impact / roar moment inside them */
  attackDur: 2.4,
  roarDur: 2.8,
  impactAt: 1.2,
  roarAt: 0.45,
  /** impact centre in front of the boss, m, and its radius */
  reach: 3.12,
  /** The planted torso is narrower than the crowd collision hull. */
  torso: 1.12,
  impactR: 3.8,
  /** soldiers closer than this get attacked; buildings within `bldReach` of the body */
  solReach: 4.2,
  bldReach: 3,
  atkCd: 0.6,
  /** roar every n seconds of walking; wakes dormant zombies within wakeR after wakeMin..wakeMin+1 s */
  roarEvery: 22,
  wakeR: 30,
  wakeMin: 0.2,
  /** turn rate while walking, per s; the boss slows down while facing away from its goal: full speed when the
   *  cosine of the angle to it is 1, none at turnSlow or less */
  turn: 1.5,
  turnSlow: 0.2,
  /** body half-width for wall collision, m; small zombies within shoveR are pushed aside */
  bodyR: 1.3,
  shoveR: 2.2,
  /** trees whose cell centre is within trampleR of the boss's feet are felled away from it; a felled tree crushes
   *  zombies and soldiers within crushW of its fall line (base to top) for crushDmg (chaos) when it lands */
  trampleR: 2.6,
  crushW: 1.2,
  crushDmg: 120,
} as const;

/** Multi-phase boss fight rules (boss.ts): phase 2 at p2Hp summons elite guards & unlocks charge; phase 3 at p3Hp
 *  enrages speed/attack cadence and unleashes periodic Death Novas. */
export const BOSS_PHASE = {
  p2Hp: 0.7,
  p3Hp: 0.35,
  p2Guards: 4,
  guardRing: 3.5,
  chargeCd: 14,
  chargeDur: 1.15,
  chargeSpd: 3.1,
  chargeMin: 5,
  chargeMax: 16,
  p3Spd: 1.3,
  p3AtkMul: 0.7,
  echoAt: 1.95,
  echoR: 6.3,
  echoDmg: 48,
  novaCd: 12,
  novaR: 10,
  novaUnitDmg: 120,
  novaBldDmg: 160,
} as const;
/** A felled tree's fall (view and the sim's crush timer, tree-crush.ts): `dur` s to tip over about its base (`ease`
 *  power), at most `max` at once, its top landing `reach` m (× tree scale) from the base. */
export const FELL = { dur: 0.8, ease: 2, max: 16, reach: 6 } as const;
/** Narrow ground is the last resort. Wall cost accounts for time spent breaking through. */
export const FLOW_DEF = {
  minGap: 0.4,
  wallHpGap: 2,
  wallBase: 6,
  wallHpPer: 45,
  narrow: 1000,
  domain: 4, // a step through a neutral domain
  localSearch: 512,
} as const;

/** Forced march on long approaches only. Return to combat pace well outside tower range. */
export const MARCH = { normal: 48, full: 90, spread: 72, release: 16, vast: 2, cap: 7 } as const;
