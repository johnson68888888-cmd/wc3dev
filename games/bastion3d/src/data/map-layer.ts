// Map layer format: what a hand-made map adds on top of its generated terrain (landmarks, fixed camps, ground zones,
// wave sides and data-only triggers), plus the numbers of each landmark and zone kind. Pure data: the sim reads it
// (scenario/), it never runs code from a map. Anchors are [u, v] in -1..1 of the map's half-size (x = u·HALF,
// z = v·HALF; -v is north); generation snaps each to the nearest open ground (scenario/layer-gen.ts).

import { t } from '../i18n/t.ts';
import type { DomainId } from './domains.ts';
import type { FxRecipe } from './event-fx.ts';
import type { FrontierSite, Wildlife } from './frontier.ts';
import type { HallSite } from './hall-posts.ts';
import type { LootSourceKey } from './loot.ts';

/** [u, v]: -1..1 across the map, x then z. */
export type Anchor = readonly [number, number];

/** Landmark kinds: captured by standing near them with no zombie around, lost to zombies left alone there. A cache is
 *  opened instead, and a seat belongs to its master for good. */
export type SiteKind = 'mine' | 'lumber' | 'tower' | 'beacon' | 'shrine' | 'trap' | 'cache' | 'stele' | 'seat';
/** Ground zone kinds (on until a trigger turns them off, unless `off`). */
export type ZoneKind = 'swamp' | 'sanctum' | 'flood';

/** A quarter of a full turn, 0 to 3 of them. */
export type Quarter = 0 | 1 | 2 | 3;
interface SiteDoc {
  readonly id: string;
  readonly kind: SiteKind;
  /** The visual variant is independent of capture, healing and rewards. */
  readonly appearance?: 'campfire' | 'wreck' | FrontierSite;
  readonly at: Anchor;
  /** quarter turns of its front from +z (south) towards +x; none: 0 */
  readonly turn?: Quarter;
  /** shown name (default: the kind's name) */
  readonly name?: string;
  /** cache: stays shut until this camp (CampDoc id) is cleared */
  readonly guard?: string;
  /** cache: gold inside, and loot of this source */
  readonly gold?: number;
  readonly loot?: LootSourceKey;
}
interface CampDoc {
  readonly wild?: Wildlife;
  /** the guards of this great hall */
  readonly hall?: HallSite;
  /** the way its door looks */
  readonly turn?: Quarter;
  readonly id?: string;
  readonly at: Anchor;
  /** CAMPS.tiers index: 0 游荡者营地, 1 腐尸巢穴, 2 尸巫祭坛 */
  readonly tier: 0 | 1 | 2;
  /** a boss camp: the leader is a 腐化巨尸 with LAYER_RULE.bossHp × health and drops midBoss loot */
  readonly boss?: boolean;
}
interface ZoneDoc {
  readonly id: string;
  readonly kind: ZoneKind;
  readonly at: Anchor;
  /** radius, m */
  readonly r: number;
  /** starts switched off (a trigger turns it on) */
  readonly off?: boolean;
}

/** Where map-event zombies appear: at a landmark, a fixed camp, a zone, every held landmark of some kinds (a raid:
 *  an undefended one falls at once), or the wave sides. */
export type Where =
  | { readonly site: string }
  | { readonly camp: string }
  | { readonly zone: string }
  | { readonly held: readonly SiteKind[] }
  | { readonly sides: true };

/** When a trigger fires. night n: at dusk before wave n; dawn n: the dawn after wave n; every k from f: on nights
 *  (or dawns) f, f + k, ...; site: the first time it is taken; camp: when that fixed camp is cleared; bosses: when
 *  every boss camp is cleared; time: game seconds. */
export type When =
  | { readonly night: number }
  | { readonly dawn: number }
  | { readonly every: number; readonly from: number; readonly at: 'night' | 'dawn' }
  | { readonly site: string }
  | { readonly camp: string }
  | { readonly bosses: true }
  | { readonly time: number };

/** What a trigger does. say: a message; spawn: n zombies of a type (rank: elite or champion; at held landmarks n
 *  each); zone: switch a zone; surge: blood moon until dawn (zombie speed × 1 + surge); weather until dawn: storm
 *  (rain, bolts on the horde) or blizzard (snow, slower horde, shorter sight); runes: field runes across the map;
 *  gold / wood: a reward. */
export type MapAct =
  | { readonly say: string; readonly tone?: 'good' | 'warn' }
  | {
      readonly spawn: 'walker' | 'runner' | 'fat';
      readonly n: number;
      readonly at: Where;
      readonly rank?: 'elite' | 'champion';
    }
  | { readonly zone: string; readonly on: boolean }
  | { readonly surge: number }
  | { readonly weather: 'storm' | 'blizzard' }
  | { readonly runes: number }
  | { readonly gold: number; readonly wood?: number };

export interface Trigger {
  readonly when: When;
  readonly do: readonly MapAct[];
}

/** A hand-made map's layer. waveSides: the DIRS4 sides (0 east, 1 west, 2 south, 3 north) every wave
 *  comes from, the final one too (default: all four); randomCamps: × the generated camps (0: only the fixed ones). */
export interface MapLayer {
  readonly sites: readonly SiteDoc[];
  readonly camps: readonly CampDoc[];
  readonly randomCamps?: number;
  /** the neutral powers that hold a domain here (a vast map has them all) */
  readonly domains?: readonly DomainId[];
  readonly zones: readonly ZoneDoc[];
  readonly waveSides?: readonly number[];
  readonly triggers: readonly Trigger[];
  /** one line per feature, shown in the launcher and on the loading screen */
  readonly features: readonly string[];
}

/** Landmark numbers. r: capture radius m; vision: sight radius m while held; per kind: gold / wood per economy
 *  tick, tower bolts (range m, damage, period s), shrine healing (hp per s within r), trap rockfall (crowd size,
 *  radius m, damage, stun s, cooldown s). */
export const MAP_SITE = {
  r: 7,
  takeT: 3,
  loseT: 6,
  vision: 12,
  /** steps between capture checks */
  every: 5,
  mine: { name: t`金矿`, gold: 9 },
  /** what an iron and a gem mine hand over, and the seconds between: `scrap` 精铁, one shard of a jewel */
  iron: { scrap: 2, cd: 30 },
  gem: { cd: 60 },
  lumber: { name: t`伐木营地`, wood: 7 },
  tower: { name: t`哨塔废墟`, range: 20, dmg: 45, period: 1.4, vision: 24, atk: 'pierce' },
  beacon: { name: t`烽火台`, vision: 42 },
  shrine: { name: t`圣泉`, heal: 9, r: 11 },
  trap: { name: t`落石机关`, crowd: 6, r: 7, dmg: 320, stun: 2, cd: 35 },
  cache: { name: t`宝藏`, r: 3.5 },
  stele: { name: t`石碑` },
  seat: { name: t`王庭` },
} as const;

/** Solid base half-extents in 1 m cells either side of the centre, after the GLB facade rotation.
 *  The mine includes the moving cart. A ground trap has no solid cells. */
export const SITE_BODY = {
  mine: [1, 2],
  lumber: [2, 2],
  tower: [1, 1],
  beacon: [1, 1],
  shrine: [1, 1],
  trap: null,
  cache: [1, 1],
  campfire: [0, 0],
  wreck: [2, 1],
  'iron-mine': [3, 3],
  'gem-mine': [3, 3],
  'mercenary-hall': [4, 3],
  'lost-fort': [5, 5],
  gate: [2, 1],
  'resin-works': [4, 3],
  'warden-lodge': [5, 4],
  'forest-depot': [4, 4],
  stele: [1, 1],
  seat: [8, 7],
  'court-palace': [8, 7],
  'court-temple': [5, 3],
  'court-spring': [5, 4],
  'court-vault': [4, 3],
  'court-stele': [1, 1],
  'sky-palace': [7, 8],
  'sky-hive': [5, 3],
  'sky-shrine': [3, 3],
  'sky-works': [4, 5],
  'sky-vault': [4, 4],
  'arcane-palace': [5, 5],
  'arcane-college': [5, 5],
  'arcane-altar': [5, 5],
  'arcane-mine': [5, 4],
  'arcane-library': [4, 4],
  'arcane-portal': [4, 2],
} as const satisfies Record<SiteKind | NonNullable<SiteDoc['appearance']>, readonly [number, number] | null>;

/** Random maps choose from existing objectives, once the actual base and camps are known. */
export const RIM = {
  kinds: ['mine', 'lumber', 'tower', 'beacon', 'shrine', 'trap', 'cache'] as const satisfies readonly SiteKind[],
  cache: { gold: 150, loot: 'chief' },
  count: { small: 1, medium: 1, large: 2, huge: 2, giant: 2, vast: 3 },
  outer: 0.7,
  walk: 45,
  campGap: 14,
  apart: 40,
  edge: 5,
  pad: 2,
} as const;

/** Zone numbers: walking factors of zombies and of our soldiers inside, sanctum healing hp per s. */
export const ZONE = {
  swamp: { name: t`沼泽`, zSpd: 0.55, sSpd: 0.7 },
  sanctum: { name: t`圣地`, heal: 5 },
  flood: { name: t`潮水`, zSpd: 0.45, sSpd: 0.55 },
} as const;

/** Layer rules: boss camp leader health ×, storm bolts (period s, damage, radius m), blizzard (zombie walking ×, sight
 *  ×), snap search radius m. */
export const LAYER_RULE = {
  bossHp: 3.5,
  bossSc: 1.3,
  stormPeriod: 2.2,
  stormDmg: 140,
  stormR: 3.5,
  blizZSpd: 0.8,
  blizSight: 0.7,
  snapR: 26,
  /** trees cleared around a landmark, m */
  clearR: 7,
  /** a swamp or sanctum is a clearing: trees go within this share of its radius */
  zoneClear: 0.8,
  /** fixed camps nearer than this to the command centre are dropped, m */
  campNear: 30,
} as const;

/** Effects of the map events (fx/present-map.ts). */
export const MAP_FX = {
  siteTaken: { sparks: [1.4, 26, 4], shock: [3, true], flash: [1.6, 30], sound: 'capture' },
  siteLost: { dust: [14, 1.4, 0.8], shock: [2.5, false], sound: 'alert' },
  /** at the struck zombie */
  siteShot: { sparks: [1, 10, 4], flash: [1, 18] },
  rockfall: { debris: [26, 6, 0.5], dust: [30, 2.5, 1.3, 1.5], crack: 5, sound: 'crash', shake: 0.6, seenR: 10 },
  cacheOpen: { sparks: [1, 40, 5], flash: [1.4, 40], shock: [2, true], sound: 'coin' },
  zoneSwitch: { dust: [24, 2, 1.2, 1.6], sound: 'castWind' },
  sky: { sound: 'horn', shake: 0.15 },
} as const satisfies Record<string, FxRecipe>;
/** Toast when a zone switches on / off, by kind. */
export const ZONE_SAY = {
  swamp: [t`沼泽漫开了`, t`沼泽退去了`],
  sanctum: [t`圣地显现了：其中的部队持续恢复生命`, t`圣地的光芒消散了`],
  flood: [t`涨潮了：海岸被潮水淹没，在水中行动缓慢`, t`退潮了`],
} as const satisfies Record<ZoneKind, readonly [string, string]>;
/** Landmark lettering in em, clearance above the roof in metres, zone ground tints in linear RGBA. */
export const MAP_LOOK = {
  label: {
    silver: 0xd4d4ce,
    gold: 0xffdd00,
    gap: 0.08,
    /** Advance of a space between English words. */
    space: 0.32,
    /** Half the height of an English capital: Latin glyphs sit on a baseline instead of being centred one by one. */
    capMid: 0.35,
    depth: 0.055,
    segments: 2,
    shadow: 0.043,
    minSize: 0.48,
    maxSize: 1.22,
    distanceScale: 0.032,
    clearance: 0.28,
    flame: 1.24,
    base: 0.52,
    middle: 0.43,
    highlight: 0.34,
    side: 0.026,
  },
  zone: {
    swamp: [0.12, 0.15, 0.06, 0.7],
    sanctum: [1.0, 0.85, 0.45, 0.3],
    flood: [0.08, 0.2, 0.32, 0.7],
  },
} as const satisfies { zone: Record<ZoneKind, readonly number[]>; label: object };
