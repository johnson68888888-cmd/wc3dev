// Game-level numbers: starting resources, economy tick, wave schedule and mix, dormant clusters, projectile flight.
// Balance changes go here.

import { t } from '../i18n/t.ts';

export const START = { gold: 300, wood: 180 } as const;
/** Rangers standing in a row `START_RANGER_Z` m in front of the command centre at the start. */
export const START_RANGERS = 4;
export const START_RANGER_Z = 4.2;
/** Projectile flight: every shot lands at hitY m; without its own arc it peaks arcPerM per m of range, at most
 *  arcMax m, above the straight line. */
export const FLIGHT = { hitY: 1, arcPerM: 0.08, arcMax: 2.5 } as const;
/** Seconds between income payouts. */
export const ECO_TICK = 5;

/** Number of waves; the last one (wave WAVES) is the final assault with the boss. */
export const WAVES = 9;
export const HELL = { v: 2.5, name: t`地狱`, kingWave: 9, waves: 12, breachPerStep: 128 } as const;
export const ENDLESS = {
  king: { gold: 0, wood: 0, essence: 240, bone: 80, soul: 60, seconds: 90 },
  father: { gold: 0, wood: 0, essence: 360, bone: 120, soul: 100, seconds: 120 },
  cooldown: 2,
  period: 3,
  crowd: 12,
  extraSpread: 2,
  backlog: 2,
} as const;
export const NIGHTMARE = { v: 2.2, name: t`噩梦` } as const;
/** Menu difficulty choices: v multiplies wave and sleeping-group sizes. */
export const DIFFICULTIES = [
  { v: 0.6, name: t`简单` },
  { v: 1, name: t`普通` },
  { v: 1.5, name: t`困难` },
  NIGHTMARE,
  HELL,
] as const satisfies readonly { v: number; name: string }[];
/** End-of-run score (0..100): a win, the waves reached out of WAVES, a clean base, minus each non-wall building lost
 *  and each soldier fallen. */
export const SCORE = { win: 40, progress: 40, base: 20, leak: 3, fallen: 0.5 } as const;
/** Letter grades by lowest score, highest first. */
export const GRADES = [
  { grade: 'S', min: 90 },
  { grade: 'A', min: 75 },
  { grade: 'B', min: 55 },
  { grade: 'C', min: 35 },
  { grade: 'D', min: 0 },
] as const satisfies readonly { grade: string; min: number }[];
/** Seconds until the first wave, then between waves. */
export const FIRST_WAVE = 120;
export const WAVE_GAP = 110;

/** Wave k: size = (base + perWave * k) * difficulty, final wave `final`; mixes grow from wave `from`. */
export const WAVE_DEF = {
  size: { base: 40, perWave: 60, final: 1200 },
  runners: { from: 2, base: 0.12, perWave: 0.02 },
  fats: { from: 4, base: 0.04, perWave: 0.012 },
  /** Growth of every hostile unit by the wave it belongs to (a wave's own; any other: the wave under way when it
   *  appeared): armor + armorPerWave × (k - 1), hp × (1 + hpPerWave × (k - 1)), hits on soldiers and the hero × (1 +
   *  dmgPerWave × (k - 1)), hits on buildings × (1 + bldDmgPerWave × (k - 1)); elites and camps on top; in Hell the
   *  hell* rates. The king and the
   *  hive hero keep their own numbers. */
  hpPerWave: 0.25,
  dmgPerWave: 0.2,
  /** armor points every hostile unit gains per wave (counters weapon tech, like hits counter armor tech) */
  armorPerWave: 0.25,
  bldDmgPerWave: 0,
  /** Nightmare stands between the rates above and Hell's. */
  nightHpPerWave: 0.34,
  nightDmgPerWave: 0.26,
  hellHpPerWave: 0.42,
  hellDmgPerWave: 0.3,
  hellBldDmgPerWave: 0,
  /** seconds over which a wave's zombies arrive */
  spread: { base: 12, perWave: 1.5, final: 35 },
  /** waves from this one attack from two sides */
  twoSidesFrom: 5,
  /** warning this many seconds before a wave */
  warnBefore: 30,
  /** king arrives this long after his wave starts */
  bossDelay: 8,
  /** wave zombies spawn in a band `inner`..`outer` m in from each map edge, at least `side` m in from the side's
   * ends; a side without free cells there uses any free cell within `far` m of the map edge (all measured from the
   * map edge, so every map size works) */
  edge: { inner: 20, outer: 3, side: 26, far: 26 },
  /** on large / off-centre maps, waves stage `min`..`max` m of flow distance from player buildings (at least `minDist`
   *  m from CAMP) so hordes reach the perimeter inside the night instead of marching across 300 m of fog */
  stage: { min: 56, max: 88, minDist: 34 },
  /** a wave zombie appears within ± jitter / 2 m of its spawn cell's centre */
  jitter: 0.8,
} as const;

/** Sleeping zombie groups placed at game start, `near` m from the camp up to `edge` m in from the map edge;
 *  `groups` on a BASE_SIZE map, scaled by the ring's area on others; `cap` reserves horde slots for wave spawns. */
export const DORMANT = {
  near: 38,
  edge: 4,
  groups: 45,
  cap: 2000,
  tries: 600,
  /** minimum distance between group centres, m */
  spacing: 11,
  /** group size = (base + rand * u + perMetre * distance) * sqrt(difficulty) */
  size: { base: 5, rand: 8, perMetre: 0.08 },
  radius: 3.2,
  /** fat zombies only beyond `fatFrom` metres */
  fatFrom: 60,
  fatChance: 0.08,
  runnerChance: 0.1,
} as const;

/** Fog of war (vision.ts): vision cells are `cell` m across (a divisor of every MAP_SIZES edge), refreshed every
 *  `step` sim steps from the `sight` of soldiers and buildings (× the night factor, game-state.ts sight); burning
 *  hero patches light `fireLight` m beyond their radius, day and night. */
export const VISION = { cell: 4, step: 5, fireLight: 6 } as const satisfies Record<string, number>;

/** Walking speed on relief: factor = 1 - rise/run × (`up` uphill, `down` downhill), measured over a `probe` m step
 *  and clamped to min..max (slope-speed.ts). `wet` (rain / snow ground): × on the uphill penalty and × on the
 *  downhill bonus. */
export const SLOPE = {
  probe: 0.8,
  up: 0.6,
  down: 0.25,
  min: 0.75,
  max: 1.15,
  wet: { rain: { up: 1.8, down: 0.4 }, snow: { up: 2.2, down: 0.2 } },
} as const;
