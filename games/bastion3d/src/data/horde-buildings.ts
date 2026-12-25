// The horde's buildings (design/horde-buildings.md 4): nests (尸巢, the Horde King's is the main nest 主巢), bone-spike
// towers (骨刺塔) and spawning pools (孵化池), all of medium flesh armor and weak to fire; and its rot ground (腐土).
// Merged into data/buildings.ts's table, so they are ordinary buildings of the faction that lists them.
import { t } from '../i18n/t.ts';
import { ECO_TICK } from './game.ts';

/** Carrion a nest yields each economy tick, before the difficulty (INDUSTRY.rate) */
const FLESH = 4;
/** Building rows, merged into data/buildings.ts TABLE (the fields are BuildingDef's). */
export const HORDE_TABLE = {
  hive: {
    name: t`主巢`,
    sight: 14,
    w: 10,
    hp: 4500,
    gold: 0,
    wood: 0,
    essence: 0,
    bt: 45,
    terr: 16,
    h: 6.5,
    ie: FLESH,
    alarm: 20,
    armorType: 'medium',
    armor: 5,
    flammable: 0.6,
    burnPct: 0.01,
    lair: true,
    note: t`每 ${ECO_TICK} 秒产 ${FLESH} 腐肉，难度越高产得越多，周围长腐土。拆巢引出尸王，地狱下天父和剩余尸潮也会立即出战。`,
  },
  nest: {
    name: t`尸巢`,
    sight: 12,
    w: 7,
    fells: true,
    hp: 3000,
    gold: 0,
    wood: 0,
    essence: 200,
    bt: 45,
    terr: 16,
    h: 5,
    ie: FLESH,
    alarm: 20,
    foeGap: 45,
    siteHp: 0.3,
    armorType: 'medium',
    armor: 5,
    flammable: 0.6,
    burnPct: 0.01,
    note: t`尸潮的据点。每 ${ECO_TICK} 秒产 ${FLESH} 腐肉，难度越高产得越多，周围长腐土，旁边睡着守卫。所有尸巢被毁即提前获胜。`,
  },
  totem: {
    name: t`嚎叫图腾`,
    sight: 14,
    w: 2,
    hp: 700,
    gold: 0,
    wood: 0,
    essence: 80,
    bt: 20,
    terr: 0,
    h: 3.6,
    alarm: 25,
    siteHp: 0.3,
    armorType: 'medium',
    armor: 2,
    flammable: 0.6,
    burnPct: 0.01,
    note: t`14 米内腐土上的尸潮单位回血翻倍，受到伤害减少 15%。受击唤醒 25 米内的守卫。`,
  },
  pit: {
    name: t`尸坑`,
    sight: 10,
    w: 3,
    hp: 900,
    gold: 0,
    wood: 0,
    essence: 80,
    bt: 20,
    terr: 0,
    h: 1.6,
    siteHp: 0.3,
    armorType: 'medium',
    armor: 3,
    flammable: 0.6,
    burnPct: 0.01,
    note: t`吞食 14 米内新倒下的未燃尸体，每具获得 1 腐肉，每 5 秒最多 6 具。`,
  },
  spike: {
    name: t`骨刺塔`,
    sight: 18,
    w: 2,
    hp: 900,
    gold: 0,
    wood: 0,
    essence: 60,
    bt: 20,
    terr: 0,
    h: 5,
    range: 16,
    dmg: 32,
    rate: 1.5,
    atkType: 'pierce',
    alarm: 20,
    foeGap: 40,
    siteHp: 0.3,
    armorType: 'medium',
    armor: 2,
    flammable: 0.6,
    burnPct: 0.01,
    note: t`只守尸巢。受击时唤醒并召回 20 米内的守卫。`,
  },
  pool: {
    name: t`孵化池`,
    sight: 10,
    w: 4,
    hp: 1200,
    gold: 0,
    wood: 0,
    essence: 100,
    bt: 30,
    terr: 0,
    h: 2,
    siteHp: 0.3,
    armorType: 'medium',
    armor: 3,
    flammable: 0.6,
    burnPct: 0.01,
    note: t`研究变异，附近尸巢派出的胖尸比例翻倍。`,
  },
} as const;

/** Rot ground (腐土): the claim of a nest grows `grow` m/s up to its terr radius and, once it falls, shrinks to nothing
 *  over `recede` s; fire on a rot cell burns it back for `burnBlock` s. The horde's crowd heals `heal` of its max hp
 *  per s on it; its buildings with no claim of their own (towers, pools) lose `decay` of theirs per s off it. Claims
 *  are redrawn every `tick` s. */
export const ROT = { grow: 1, recede: 30, burnBlock: 10, heal: 0.01, decay: 0.03, tick: 1 } as const;

/** The nests a game starts with (a hive and `start` nests, free): centres from `near` of the way out to `edge` m in
 *  from the map edge, `spacing` m apart and `campGap` m from camps and landmarks (the hive the farthest from the
 *  command center); each sleeps `guards` zombies (type names of data/zombies.ts) `guardR` m around it. At most `max`
 *  nests stand at once, the hive included. */
export const NESTS = {
  start: 2,
  max: 5,
  near: 0.5,
  edge: 14,
  spacing: 40,
  campGap: 34,
  tries: 400,
  guards: ['walker', 'walker', 'walker', 'walker', 'runner', 'runner', 'fat'],
  guardR: [4, 9],
  /** The hive: spots looked at, and what each step of room for its walls (buildings/nest-room.ts) is worth against half
   *  a map's distance from the city */
  scouted: 600,
  roomPull: 0.5,
  /** trees felled round a colony, m */
  clearing: 15,
} as const;

/** How the horde raises buildings (design/horde-buildings.md 5). A tower grows by a nest hit within `threatT` s or with
 *  a player unit within `threatR` m, at most `spikes` a nest, `spikeR` m out on the side nearest the command center; a
 *  pool once wave `poolWave` came, at most `pools` a nest, `poolR` m out on the far side. A new nest is reached by a
 *  rot lane `lane` m wide from a nest, to the spot `reach` m away nearest the command center (on a small map that is
 *  along the band), at least `ccGap` m from it and `campGap` / `siteGap` m from camps and landmarks; never within
 *  `calm` s of the next wave. Spots are looked for at `tries` bearings and `rings` distances. Once the army fire it
 *  remembers (Horde.army, summed) reaches `brace`, the nest nearest the command center braces for a push the same way
 *  between waves (need `braceNeed`). */
export const RAISE = {
  brace: 200,
  braceNeed: 0.4,
  threatT: 60,
  threatR: 30,
  spikes: 2,
  spikeR: [6, 12],
  pools: 1,
  poolWave: 3,
  poolR: [6, 11],
  lane: 2.5,
  reach: [32, 48],
  ccGap: 60,
  campGap: 16,
  siteGap: 7,
  calm: 90,
  tries: 24,
  rings: 3,
} as const;

/** Troops the horde buys with essence at each warning (design/horde-buildings.md 6): each nest sends up to `max`,
 *  each costing `cost` essence by type (walker, runner, fat); `keep` essence stays for building (a whole nest while a
 *  lane is out). Runner and fat shares as given; a nest with a grown pool sends `poolMul` times the fats. They come out
 *  over `spread` s. */
export const TROOPS = {
  max: 12,
  cost: [10, 14, 24],
  keep: 100,
  runner: 0.3,
  fat: 0.12,
  /** essence past the reserve by this much is spent on a raid by night (ai/horde-troops.ts surge) */
  surge: 800,
  poolMul: 2,
  spread: 20,
  group: 4,
  wait: 12,
  rallyR: 3,
  defendT: 8,
  defendR: 18,
  /** a nest under attack buys `guardPer` defenders a player soldier within RAISE.threatR m of it, at most `guardMax`
   *  near it or on their way (ai/horde-guard.ts) */
  guardPer: 1.5,
  guardMax: 16,
  /** a charged door group steers itself to the flank at most `march` s after it first came out; then it goes by the
   *  ordinary chase like the wave (a jam behind a wall gap ends). Once the horde is all in (残局), a group whose nest
   *  is not under attack chases at once */
  march: 240,
  flank: 30,
  approach: 5,
  avoid: 19,
} as const;
