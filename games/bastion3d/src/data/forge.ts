// The forge at a shop: salvaging gear into materials, upgrading an item's main affix, rerolling a random affix.
// Balance changes go here.

/** Materials and their names (G.mats). */
export const MATS = {
  scrap: '精铁',
  dust: '铭刻石',
  essence: '升品石',
  rubyChip: '碎红玉',
  ruby: '红玉',
  rubyFine: '完美红玉',
  jadeChip: '碎翠玉',
  jade: '翠玉',
  jadeFine: '完美翠玉',
  sapphireChip: '碎蓝玉',
  sapphire: '蓝玉',
  sapphireFine: '完美蓝玉',
} as const;
export const JEWELS = [
  ['rubyChip', 'ruby', 'rubyFine'],
  ['jadeChip', 'jade', 'jadeFine'],
  ['sapphireChip', 'sapphire', 'sapphireFine'],
] as const;
export const COMBINE = 3;
export type MatKey = keyof typeof MATS;
export const MAT_KEYS = Object.keys(MATS) as MatKey[];
export type MatCost = Partial<Record<MatKey, number>>;

/** Guaranteed material payouts by quality. */
export const SALVAGE = [
  { scrap: 1 },
  { scrap: 2 },
  { scrap: 4 },
  { scrap: 6, dust: 1 },
  { scrap: 10, dust: 2, essence: 1 },
] as const satisfies readonly MatCost[];
export const SALVAGE_BONUS: Partial<Record<number, { mat: MatKey; odds: number }>> = {
  2: { mat: 'dust', odds: 0.2 },
  3: { mat: 'essence', odds: 0.3 },
};
/** One-click salvage of the backpack (the slots past HERO.slots): gear up to a quality the player picks (QUALITY
 *  order, `maxQ` by default: blue; at most `topQ`: purple), never what auto-salvage spares (gear/reclaim.ts spared:
 *  growth, set, legendary), soul box or artifact gear. */
export const SALVAGE_BAG = { maxQ: 2, topQ: 3 } as const;

/** Each smelt spends a batch. Both legion tracks use the same ascending point prices. */
export const LEGION = {
  batch: { scrap: 4 },
  costs: [1, 2, 3],
  dmg: 0.03,
  speed: 0.02,
} as const;
export type ForgeTrack = 'dmg' | 'speed';

/** Upgrades +1 to +max: each adds `step` × every affix; guaranteed 100% success at every level. The label and
 *  glow of an upgraded slot step up at each of `tiers` (style/inventory.css .upl). */
export const UPGRADE = {
  max: 10,
  step: 0.06,
  main: 0.1,
  gem: 0.25,
  caps: [0, 4, 7, 10, 10],
  cost: [2, 3, 4, 5, 7, 9, 12, 15, 19, 24].map((scrap) => ({ scrap })),
  odds: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  tiers: [1, 4, 7, 10],
} as const satisfies {
  max: number;
  step: number;
  main: number;
  gem: number;
  caps: readonly number[];
  cost: readonly MatCost[];
  odds: readonly number[];
  tiers: readonly number[];
};

/** Rerolling one random affix besides the main one (a new kind, never one the item has): its cost. */
export const PROMOTE: Readonly<Record<number, number>> = { 2: 1, 3: 3 };
export const REROLL = { cost: { dust: 1 } } as const satisfies { cost: MatCost };

// Craftable bases (the hero chooses the matching weapon and offhand variant).
export const BLUEPRINTS = { bow: 20, mail: 16, shield: 16, helm: 12, greaves: 12, amulet: 14, ring: 14 } as const;
export type Plan = keyof typeof BLUEPRINTS;
export const BIAS = [
  { main: 'str', favor: ['hp', 'armor', 'splash'] },
  { main: 'agi', favor: ['rate', 'crit', 'evade'] },
  { main: 'int', favor: ['range', 'main'] },
] as const;

export type Jewel = (typeof JEWELS)[number][number];
export const JEWEL_KEYS: readonly Jewel[] = JEWELS.flat();
export const GEM_VALUES = {
  weapon: [
    [0.1, 0.2, 0.35],
    [0.1, 0.2, 0.35],
    [0.08, 0.15, 0.25],
  ],
  armor: [3, 6, 10],
  trinket: [
    [80, 160, 280],
    [0.04, 0.08, 0.14],
    [0.02, 0.04, 0.07],
  ],
} as const;
export const GEM_SKILLS = {
  watcher: ['pierce', 'flare', 'dawn'],
  iron: ['stomp', 'bulwark', 'unbowed'],
  blademaster: ['dash', 'windwalk', 'bladestorm'],
  lichking: ['frostnova', 'raiseghoul', 'frostwyrm'],
} as const;

/** One blood forge per item. A backlash stays until cleansed. */
export const BLOOD = { cost: 1, wash: 3, quench: 0.45, grow: 0.25, wound: 1.08, wither: 0.5 } as const;
