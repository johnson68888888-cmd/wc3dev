// Event presentation numbers: one effect recipe per sim event (present.ts plays them), the picks between them, timing.

/** Sound cue id triggered by an effect recipe (dispatched in fx/fx-play.ts). */
export type FxSound =
  | 'crash'
  | 'slam'
  | 'bell'
  | 'roar'
  | 'horn'
  | 'boom'
  | 'frost'
  | 'frostHeavy'
  | 'zap'
  | 'heal'
  | 'slash'
  | 'hit'
  | 'crit'
  | 'splat'
  | 'splatFire'
  | 'castFire'
  | 'castDark'
  | 'castWind'
  | 'castArcane'
  | 'build'
  | 'upgrade'
  | 'coin'
  | 'loot0'
  | 'loot1'
  | 'loot2'
  | 'loot3'
  | 'loot4'
  | 'level'
  | 'capture'
  | 'alert';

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
  crack?: number;
  /** a lasting crater this many m in radius (× the size it is played with) stays on the ground */
  crater?: number;
  thump?: number;
  sound?: FxSound;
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
  soldierRise: { blood: [0.5, 12, 2], sound: 'castDark' },
  requiem: { flash: [1, 22], dust: [10, 3, 0.5], sound: 'bell', shake: 0.155, seenR: 10 },
  lament: { thump: 0.45 },
  sniperShot: { sparks: [0, 6, 3.2], flash: [0, 8] },
  splash: { dust: [10, 2.5, 0.7], sparks: [0.5, 12, 5], sound: 'boom' },
  placed: { dust: [14, 1.2, 0.9], sound: 'build' },
  wallPlaced: { dust: [3, 1.2, 0.5], sound: 'build' },
  bldHitDust: { dust: [2, 1, 0.5] },
  wallChip: { debris: [3, 2.3, 0.085], dust: [2, 0.68, 0.23] },
  bldHitHard: { debris: [2, 3, 0.1], thump: 0.25 },
  fleshRuin: { blood: [0.9, 26, 3.1], shock: [1.2, false], sound: 'slam', shake: 0.15, seenR: 4 },
  ruin: {
    debris: [6, 4, 0.12],
    dust: [10, 1.8, 0.8, 2.2],
    embers: [8, 1],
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
    sound: 'crash',
    shake: 0.35,
    seenR: 4,
  },
  demolished: { dust: [14, 1.5, 0.9], sound: 'crash' },
  wallUpgraded: { dust: [3, 0.8, 0.45] },
  upgraded: { dust: [16, 1.4, 0.9], sparks: [0, 24, 5], sound: 'upgrade' },
  wallsUpgraded: { sound: 'upgrade' },
  repairsStarted: { sound: 'build' },
  waveStart: { sound: 'horn', shake: 0.15 },
  bossImpact: {
    crater: 3.4,
    dust: [12, 4, 1.05, 1.2],
    sound: 'slam',
    shake: 0.95,
  },
  bossRoar: { sound: 'roar', shake: 0.4 },
  heroLevel: { sparks: [1.2, 30, 5], flash: [1.5, 30], shock: [2.5, true] },
  /** a bolt lands: electric crack at impact while distant thunder rolls in */
  lightning: {
    flash: [3, 120],
    sparks: [0.5, 30, 6],
    embers: [8, 0.8],
    thump: 0.5,
    sound: 'zap',
    shake: 0.3,
    seenR: 12,
  },
  promoted: { sparks: [0.6, 14, 3], flash: [1.2, 25] },
  heroFell: { blood: [0.8, 14, 2], dust: [8, 1, 0.6], sound: 'slam' },
  heroHeal: { sparks: [1, 14, 2], flash: [1, 10] },
  itemTrade: { sound: 'coin' },
  lootPick: { sparks: [0.6, 8, 2] },
  pierceCast: { flash: [1.4, 20], sound: 'castArcane' },
  flareCast: { flash: [3, 35], sparks: [3, 30, 4], sound: 'castFire' },
  flareBurn: { sparks: [0.2, 6, 2.5], dust: [2, 0.6, 0.6] },
  dawnCast: {
    flash: [2, 70],
    sparks: [1.5, 60, 9],
    dust: [30, 3, 1.2, 1.6],
    sound: 'horn',
    shake: 0.4,
  },
  heroLearn: { sparks: [1.4, 16, 3], flash: [1.6, 12] },
  ccFall: { shock: [14, true], flash: [3, 80], sound: 'crash', shake: 1 },
  campCleared: { sparks: [1.4, 30, 5], shock: [3, true], flash: [1.5, 25], sound: 'capture' },
  championDie: { dust: [12, 1.8, 0.9], shock: [3.5, false], thump: 0.45, sound: 'capture', shake: 0.2, seenR: 6 },
  champion: { sound: 'roar', shake: 0.2 },
  /** chain lightning: at each zombie it reaches; `chainArc` at `chainDots` points along each jump */
  chainHit: { sparks: [0, 12, 4], flash: [0.3, 18], sound: 'zap' },
  chainArc: { sparks: [0, 2, 1.2] },
  forge: { sparks: [0.8, 14, 3] },
  forgeUp: { sparks: [1, 30, 5], flash: [1.2, 25] },
  /** a forge upgrade reaching UPGRADE.tiers[1..3] (+4, +7, +10): ever bigger */
  forgeUp2: { sparks: [1, 50, 6], shock: [1.2, false], flash: [1.4, 40], sound: 'upgrade' },
  forgeUp3: { sparks: [1.2, 80, 7], shock: [1.8, true], flash: [1.6, 60], sound: 'upgrade', shake: 0.12, seenR: 8 },
  forgeUp4: {
    sparks: [1.4, 140, 9],
    shock: [3, true],
    flash: [2, 110],
    sound: 'horn',
    shake: 0.3,
    seenR: 8,
  },
  /** the light of a weapon that awakens, on its blow (heroes/rites-awaken.ts draws the rest) */
  weaponAwake: { flash: [2.4, 120], sound: 'horn' },
  /** iron guard: shock ring × the stomp radius; cleave's × the cleave radius */
  stompCast: {
    dust: [24, 2.5, 1, 1.2],
    debris: [6, 4, 0.12],
    sound: 'slam',
  },
  bulwarkCast: { flash: [1.2, 30], sparks: [1.2, 18, 3], sound: 'castArcane' },
  unbowedCast: { flash: [2, 45], sparks: [2.2, 36, 4], sound: 'horn' },
  windwalkCast: { dust: [14, 2.2, 0.7], sparks: [1, 16, 4], flash: [1.2, 22], sound: 'castWind' },
  dashCast: { sparks: [1.1, 24, 5], flash: [1.3, 32], sound: 'castWind' },
  bladestormCast: {
    flash: [1.8, 55],
    sparks: [1.4, 48, 8],
    dust: [22, 3, 1, 1.4],
    sound: 'horn',
    shake: 0.25,
    seenR: 8,
  },
  frostnovaCast: { sound: 'frostHeavy' },
  raiseghoulCast: { dust: [18, 2.2, 0.9, 1.1], sound: 'castDark' },
  frostwyrmCast: {
    dust: [18, 3.2, 1.2, 1.4],
    sound: 'roar',
    shake: 0.32,
    seenR: 10,
  },
  shieldHit: { sound: 'hit' },
  cleaveHit: { sparks: [0.8, 8, 3], dust: [4, 1, 0.5], sound: 'slash' },
  treeFell: { dust: [5, 0.8, 0.5] },
  treeLand: { dust: [8, 1.4, 0.7], thump: 0.25, shake: 0.05, seenR: 4 },
  /** a corpse the witch calls up */
  deadRise: { dust: [6, 1.1, 0.6], sound: 'castDark' },
  breakerBurst: { debris: [8, 4, 0.14], dust: [14, 2.2, 1, 1.4], sound: 'boom', thump: 0.4, shake: 0.14, seenR: 6 },
  /** a bloater bursts; a burning one also throws flame (the picture: legion/bursts.mjs) */
  bloatBurst: {
    blood: [0.8, 30, 3.5],
    dust: [14, 2, 1, 1.4],
    sound: 'splat',
    shake: 0.08,
    seenR: 6,
  },
  bloatBurstBurning: {
    blood: [0.8, 30, 3.5],
    dust: [14, 2, 1, 1.4],
    embers: [10, 0.4],
    sound: 'splatFire',
    shake: 0.08,
    seenR: 6,
  },
  corpseBurst: { blood: [0.6, 22, 4], dust: [6, 1.8, 0.7], shock: [1, true], flash: [0.6, 20], sound: 'splatFire' },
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

/** Gear falls, by quality (data/quality.ts order): visual-only bursts from common to legendary (silent by design). */
export const LOOT_FX = [
  {},
  { sparks: [0.3, 6, 1.5] },
  { sparks: [0.5, 14, 2.5], flash: [1, 12] },
  { sparks: [0.8, 26, 4], flash: [1.5, 30], shock: [1.4, true] },
  { sparks: [1, 60, 7], flash: [2, 80], shock: [2.4, true], shake: 0.25 },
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

/** The crowned stag's skills, in the order of STAG_CASTS: as he rears or lowers his crown, and as the skill strikes. */
export const STAG_FX = {
  warn: [{ sound: 'castDark' }, { sound: 'castDark', thump: 0.4 }, { thump: 0.5, dust: [6, 1.2, 0.7] }],
  strike: [
    { sound: 'slam', dust: [10, 2.6, 0.9], shake: 0.3, seenR: 12 },
    { sound: 'crash', dust: [14, 3, 1], shake: 0.45, seenR: 14 },
    { sound: 'castWind', thump: 0.7, dust: [12, 2.4, 1], shake: 0.25, seenR: 10 },
  ],
} as const satisfies Record<string, readonly FxRecipe[]>;

/** The five calamities: a nest that comes up or goes down in sight or sets its creature free, and the father's bell as
 *  he turns time back. */
export const CALAMITY_FX = {
  rise: { sound: 'crash', dust: [30, 3.2, 1.6, 1.8], debris: [10, 4, 0.16], shake: 0.4, seenR: 24 },
  sink: { sound: 'slam', dust: [30, 2.6, 1.8, 2], shake: 0.3, seenR: 20 },
  toll: { sound: 'bell', dust: [12, 3, 0.6], flash: [1, 26], shake: 0.2, seenR: 16 },
} as const satisfies Record<string, FxRecipe>;
