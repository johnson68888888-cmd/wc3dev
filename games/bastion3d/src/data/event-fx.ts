// Event presentation numbers: one effect recipe per sim event (present.ts plays them), the picks between them, timing.

/** One effect bundle at an event's point. Heights (blood / sparks / flash y) are m above the height it is played at;
 *  the shock ring size is multiplied by the size it is played with. Every part is optional. */
export interface FxRecipe {
  blood?: readonly [y: number, n: number, spd: number];
  sparks?: readonly [y: number, n: number, spd: number];
  dust?: readonly [n: number, spd: number, size: number, life?: number];
  debris?: readonly [n: number, spd: number, size: number];
  shock?: readonly [size: number, hot: boolean];
  /** embers within ± w / 2 (× the size it is played with) */
  embers?: readonly [n: number, w: number];
  flash?: readonly [y: number, power: number];
  /** a rubble heap this many m wide (× the size it is played with) stays behind and sinks away */
  rubble?: number;
  crack?: number;
  /** a lasting crater this many m in radius (× the size it is played with) stays on the ground */
  crater?: number;
  thump?: number;
  sound?: 'crash' | 'slam' | 'roar' | 'horn';
  /** camera shake amplitude; only when the point is within `seenR` m of the view, if given */
  shake?: number;
  seenR?: number;
}

export const EVENT_FX = {
  zombieHit: { blood: [0, 3, 1.5] },
  zombieHitHard: { blood: [0, 6, 1.5] },
  bossHit: { blood: [0, 4, 3] },
  zombieDie: { blood: [1, 10, 2.2], dust: [3, 0.7, 0.5] },
  fatDie: { blood: [1, 26, 3.5], dust: [10, 1.5, 0.8], thump: 0.5 },
  soldierHit: { blood: [1.2, 3, 1.5] },
  soldierRise: { blood: [0.5, 12, 2] },
  sniperShot: { sparks: [0, 3, 2] },
  /** shock ring × the splash radius */
  splash: { dust: [10, 2.5, 0.7], sparks: [0.5, 12, 5], shock: [1.6, true], flash: [1, 25], thump: 0.35 },
  placed: { dust: [14, 1.2, 0.9] },
  wallPlaced: { dust: [3, 1.2, 0.5] },
  bldHitDust: { dust: [2, 1, 0.5] },
  bldHitHard: { debris: [2, 3, 0.1], thump: 0.25 },
  fleshRuin: { blood: [0.9, 26, 3.1], shock: [1.2, false], sound: 'slam', shake: 0.15, seenR: 4 },
  ruin: {
    debris: [6, 4, 0.12],
    dust: [10, 1.8, 0.8, 2.2],
    embers: [8, 1],
    rubble: 0.8,
    sound: 'crash',
    shake: 0.1,
    seenR: 4,
  },
  /** shock ring × the building width */
  bigRuin: {
    debris: [22, 7, 0.25],
    dust: [40, 3, 1.6, 2.2],
    shock: [2.2, false],
    flash: [2, 40],
    embers: [10, 0.8],
    rubble: 0.9,
    sound: 'crash',
    shake: 0.35,
    seenR: 4,
  },
  demolished: { dust: [14, 1.5, 0.9], sound: 'crash' },
  wallUpgraded: { dust: [3, 0.8, 0.45] },
  upgraded: { dust: [16, 1.4, 0.9], sparks: [0, 24, 5], thump: 0.35 },
  wallsUpgraded: { thump: 0.25 },
  repairsStarted: { thump: 0.2 },
  waveStart: { sound: 'horn', shake: 0.15 },
  bossImpact: {
    crack: 1,
    crater: 3.4,
    shock: [9, true],
    debris: [18, 7, 0.16],
    dust: [50, 4, 1.3, 2],
    sparks: [0.3, 30, 7],
    flash: [1.5, 60],
    sound: 'slam',
    shake: 0.7,
  },
  bossRoar: { sound: 'roar', shake: 0.4 },
  heroLevel: { sparks: [1.2, 30, 5], flash: [1.5, 30], shock: [2.5, true], thump: 0.2 },
  /** a bolt lands: seen from afar, the thunder carries */
  lightning: {
    flash: [3, 120],
    sparks: [0.5, 30, 6],
    embers: [8, 0.8],
    sound: 'crash',
    shake: 0.3,
    seenR: 12,
  },
  promoted: { sparks: [0.6, 14, 3], flash: [1.2, 25], thump: 0.08 },
  heroFell: { blood: [0.8, 14, 2], dust: [8, 1, 0.6] },
  heroHeal: { sparks: [1, 14, 2], flash: [1, 10] },
  itemTrade: { thump: 0.12 },
  lootPick: { sparks: [0.6, 8, 2], thump: 0.1 },
  /** played at `pierceDots` points along the arrow's line */
  pierceTrail: { sparks: [1.2, 4, 2.5] },
  pierceCast: { flash: [1.4, 20], thump: 0.2 },
  /** shock ring × the patch radius */
  flareCast: { flash: [3, 35], sparks: [3, 30, 4], shock: [1, true], thump: 0.3, shake: 0.15, seenR: 4 },
  flareBurn: { sparks: [0.2, 6, 2.5], dust: [2, 0.6, 0.6] },
  /** shock ring × the burst radius */
  dawnCast: {
    flash: [2, 70],
    sparks: [1.5, 60, 9],
    shock: [1, true],
    dust: [30, 3, 1.2, 1.6],
    sound: 'horn',
    shake: 0.4,
  },
  heroLearn: { sparks: [1.4, 16, 3], flash: [1.6, 12] },
  ccFall: { shock: [14, true], flash: [3, 80], shake: 1 },
  campCleared: { sparks: [1.4, 30, 5], shock: [3, true], flash: [1.5, 25], thump: 0.3 },
  championDie: { dust: [12, 1.8, 0.9], shock: [3.5, false], thump: 0.5, shake: 0.2, seenR: 6 },
  champion: { sound: 'roar', shake: 0.2 },
  /** chain lightning: at each zombie it reaches; `chainArc` at `chainDots` points along each jump */
  chainHit: { sparks: [0, 12, 4], flash: [0.3, 18], thump: 0.08 },
  chainArc: { sparks: [0, 2, 1.2] },
  /** shock ring × the burst radius */
  forge: { sparks: [0.8, 14, 3], thump: 0.15 },
  forgeUp: { sparks: [1, 30, 5], flash: [1.2, 25], thump: 0.25 },
  /** a forge upgrade reaching UPGRADE.tiers[1..3] (+4, +7, +10): ever bigger */
  forgeUp2: { sparks: [1, 50, 6], shock: [1.2, false], flash: [1.4, 40], thump: 0.35 },
  forgeUp3: { sparks: [1.2, 80, 7], shock: [1.8, true], flash: [1.6, 60], thump: 0.45, shake: 0.12, seenR: 8 },
  forgeUp4: {
    sparks: [1.4, 140, 9],
    shock: [3, true],
    flash: [2, 110],
    thump: 0.6,
    sound: 'horn',
    shake: 0.3,
    seenR: 8,
  },
  /** iron guard: shock ring × the stomp radius; cleave's × the cleave radius */
  stompCast: {
    shock: [1, true],
    dust: [24, 2.5, 1, 1.2],
    debris: [6, 4, 0.12],
    thump: 0.45,
    shake: 0.25,
    seenR: 6,
  },
  bulwarkCast: { flash: [1.2, 30], sparks: [1.2, 18, 3], thump: 0.3 },
  unbowedCast: { flash: [2, 45], sparks: [2.2, 36, 4], shock: [2, true], sound: 'horn', shake: 0.15, seenR: 6 },
  windwalkCast: { dust: [14, 2.2, 0.7], sparks: [1, 16, 4], flash: [1.2, 22], thump: 0.18 },
  dashCast: { sparks: [1.1, 24, 5], shock: [2.2, true], flash: [1.3, 32], thump: 0.25, shake: 0.12, seenR: 6 },
  bladestormCast: {
    flash: [1.8, 55],
    sparks: [1.4, 48, 8],
    shock: [5.5, true],
    dust: [22, 3, 1, 1.4],
    sound: 'horn',
    shake: 0.25,
    seenR: 8,
  },
  frostnovaCast: { thump: 0.35 },
  raiseghoulCast: { dust: [18, 2.2, 0.9, 1.1], thump: 0.3 },
  frostwyrmCast: {
    dust: [18, 3.2, 1.2, 1.4],
    sound: 'roar',
    shake: 0.32,
    seenR: 10,
  },
  cleaveHit: { sparks: [0.8, 8, 3], dust: [4, 1, 0.5], shock: [1, false] },
  treeFell: { dust: [5, 0.8, 0.5] },
  treeLand: { dust: [8, 1.4, 0.7], thump: 0.2, shake: 0.05, seenR: 4 },
  /** a bloater bursts: shock ring × the burst radius; a burning one also throws flame */
  bloatBurst: { blood: [0.8, 30, 3.5], dust: [14, 2, 1, 1.4], shock: [1, false], thump: 0.35, shake: 0.08, seenR: 6 },
  bloatBurstBurning: {
    blood: [0.8, 30, 3.5],
    dust: [14, 2, 1, 1.4],
    shock: [1, true],
    flash: [1, 40],
    embers: [10, 0.4],
    thump: 0.35,
    shake: 0.08,
    seenR: 6,
  },
  corpseBurst: { blood: [0.6, 22, 4], dust: [6, 1.8, 0.7], shock: [1, true], flash: [0.6, 20], thump: 0.3 },
} as const satisfies Record<string, FxRecipe>;

/** Picks between recipes: a woken zombie groans with odds `groan`; hits over `hardHit` damage use the hard recipe; a
 *  hit building puffs dust with odds `bldDust` within ± width / 2, and its hard recipe from `bldHardHit` damage;
 *  buildings `bigW`+ cells wide fall as big ruins; upgrade sparks fly at `upgradeH` × height. Blood decal size per
 *  zombie type (others: min + 0..range). Bow twang volume: `big` for bolts over `bigScale`, else `small`. */
export const EVENT_PICK = {
  groan: 0.3,
  hardHit: 30,
  bldDust: 0.35,
  bldHardHit: 40,
  bigW: 3,
  upgradeH: 0.8,
  decal: { fat: 2.6, boss: 5, min: 1.3, range: 0.6 },
  twang: { bigScale: 1.5, big: 1, small: 0.35 },
  chainDots: 5,
} as const;

/** Gear falls, by quality (data/quality.ts order): ever louder from white to orange. */
export const LOOT_FX = [
  { thump: 0.06 },
  { thump: 0.08, sparks: [0.3, 6, 1.5] },
  { thump: 0.1, sparks: [0.5, 14, 2.5], flash: [1, 12] },
  { thump: 0.25, sparks: [0.8, 26, 4], flash: [1.5, 30], shock: [1.4, true] },
  { sparks: [1, 60, 7], flash: [2, 80], shock: [2.4, true], sound: 'horn', shake: 0.25 },
] as const satisfies readonly FxRecipe[];
/** Drops of quality `from` (data/quality.ts) and better, and set pieces, get a banner across the screen and a flash in
 *  their colour; the flash is skipped within `flashGap` s of the last one (busy nights). */
export const LOOT_CEREMONY = { from: 3, flashGap: 5 } as const;
/** The end screen opens `endWonMs` / `endLostMs` after the last event; at most one soldier-rose message per
 *  `riseMsgGap` s; at most `wallDust` wall-upgrade puffs per event batch, within `wallSeenR` m of the view; drops
 *  of quality `lootMsgFrom` (data/quality.ts) and better are announced. */
export const PRESENT = {
  lootMsgFrom: 2,
  endWonMs: 1500,
  endLostMs: 2500,
  riseMsgGap: 6,
  wallDust: 40,
  wallSeenR: 2,
  /** a hit this close to the screen is not an alert */
  alertSeenR: 2,
  /** event particles, debris, rings, flashes and cracks are skipped farther than this from the screen */
  fxSeenR: 6,
  /** the night warning names at most this many special zombie kinds */
  warnKinds: 3,
} as const;

/** Under-attack alerts (alerts.ts): one per `gap` s per `cell` m square (cells `stride` apart in the key), at most
 *  `max` minimap pings living `life` s and pulsing `pulse` times a second; Space jumps to one up to `recent` s old;
 *  `edgeMargin` px: inset of the off-screen edge arrows (alert-edge.ts). */
export const ALERT = {
  gap: 8,
  cell: 20,
  stride: 4096,
  max: 8,
  life: 6,
  pulse: 1.5,
  recent: 20,
  edgeMargin: 28,
} as const;

/** Player minimap ping (minimap-logic.ts): at most one per `cooldown` s, drawn for `life` s. */
export const PLAYER_PING = { cooldown: 3, life: 4 } as const;
