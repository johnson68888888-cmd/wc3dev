// Factions of a game, one registry row each (design/horde-buildings.md 2.1), and how each pair stands
// (design/faction-ai.md 4.7): rules read a row or ask the relation, never an id. A new faction is a new row.

import { t } from '../i18n/t.ts';
import type { BuildingKey } from './buildings.ts';
import { NEST_KEYS } from './calamity-nests.ts';
import { COLONY_KEYS } from './horde-sites.ts';
import { MECH_KEYS } from './sky-grid.ts';
import type { UnitKey } from './units.ts';
import { ZTYPE } from './zombies.ts';

/** Faction ids: index into FACTIONS, G.factions, the wallets and the relation table. */
export const FACTION = { player: 0, horde: 1, neutral: 2, ally: 3 } as const;
export type FactionId = (typeof FACTION)[keyof typeof FACTION];

/** Resources a faction can keep: gold and wood (the defenders), essence (尸能, the horde's, design/faction-ai.md
 *  方案二). Every wallet has every key; a faction's row says which ones it uses. */
export const RES_KEYS = ['gold', 'wood', 'essence', 'bone', 'soul'] as const;
export type ResKey = (typeof RES_KEYS)[number];
type ZTypeName = keyof typeof ZTYPE;

/** A way a faction can lose: the last of its `keys` buildings fell ('fallen'; with `boss`, once the boss is also off
 * the
 *  field), or its waves are spent ('waves': the final wave is out, the boss is dead and no wave zombie is left). */
type LoseRule =
  | { readonly kind: 'fallen'; readonly keys: readonly BuildingKey[]; readonly boss?: boolean }
  | { readonly kind: 'waves' };

export interface FactionDef {
  readonly key: keyof typeof FACTION;
  readonly name: string;
  /** palette variable (style/base.css) for its marks */
  readonly color: string;
  /** resources it keeps (its wallet's other keys stay 0) */
  readonly res: readonly ResKey[];
  /** buildings it may raise and soldiers (the soldier table) it may field */
  readonly builds: readonly BuildingKey[];
  readonly units: readonly UnitKey[];
  /** zombie types (the crowd table) of its crowds */
  readonly crowd: readonly ZTypeName[];
  /** how its buildings rise: a site that grows over its build time ('site'), or nothing to build ('none') */
  readonly build: 'site' | 'none';
  /** how it claims ground to build on: a ring around its buildings that extend it ('ring'), ground that spreads out
   *  from them over time and recedes once they fall ('spread', buildings/rot.ts), or none */
  readonly terr: 'ring' | 'spread' | 'none';
  /** who commands it: the person at this computer, or a brain (ai/ai-step.ts) */
  readonly lead: 'player' | 'brain';
  /** its crowds walk the flow field toward its enemies' buildings (world/flow.ts; at most one faction) */
  readonly flow: boolean;
  /** it holds the map's camps: their guards are its crowd (zombies/camps.ts; at most one faction) */
  readonly camps: boolean;
  /** it is out of the game once any of these holds (none: it never loses) */
  readonly lose: readonly LoseRule[];
}

const ALL_CROWD = Object.keys(ZTYPE) as ZTypeName[];

/** One row per faction, in FACTION order. */
export const FACTIONS: readonly FactionDef[] = [
  {
    key: 'player',
    name: t`守军`,
    color: '--k-unit',
    res: ['gold', 'wood'],
    builds: [
      'cc',
      'house',
      'saw',
      'dock',
      'wall',
      'swall',
      'gate',
      'frost',
      'tower',
      'ballista',
      'catapult',
      'lookout',
      'warehouse',
      'well',
      'oil',
      'barracks',
      'mercenaryCamp',
      'lordAltar',
      'altar',
      'shop',
      'brazier',
      ...MECH_KEYS,
    ],
    units: [
      'ranger',
      'sniper',
      'hero',
      'iron',
      'blademaster',
      'lichking',
      'ghoul',
      'caldera',
      'crown-stag',
      'tomb-oak',
      'colossus',
      'abyss-empress',
      'drowned-guard',
      'tide-priest',
      'ray-hunter',
      'scarlet-veil',
      'reef-pincer',
      'steel-guard',
      'sky-falcon',
      'storm-wolf',
      'sky-mender',
      'rift-scorpion',
      'sky-arbiter',
      'mountain-titan',
      'star-drake',
      'sky-emperor',
      'sky-ascended',
      'flame-adept',
      'storm-adept',
      'frost-adept',
      'star-archer',
      'rune-guard',
      'dawn-sister',
      'pyre-magister',
      'frost-saint',
      'star-archon',
      'thunder-arbiter',
      'time-weaver',
      'arcane-lord',
      'arcane-goddess',
      'arcane-empress',
      'hammer-guard',
      'dwarf-gunner',
      'woodland-pikeman',
      'net-hunter',
      'ivory-priestess',
      'dwarf-mortar',
      'guardsman',
      'firebearer',
      'mortar',
      'priest',
    ],
    crowd: [],
    build: 'site',
    terr: 'ring',
    lead: 'player',
    flow: false,
    camps: false,
    lose: [{ kind: 'fallen', keys: ['cc'] }],
  },
  {
    key: 'horde',
    name: t`尸潮`,
    color: '--wave-red',
    res: ['essence', 'bone', 'soul'],
    builds: ['hive', 'nest', 'spike', 'pool', 'totem', 'pit', ...COLONY_KEYS, ...NEST_KEYS],
    units: [],
    crowd: ALL_CROWD,
    build: 'site',
    terr: 'spread',
    lead: 'brain',
    flow: true,
    camps: false,
    lose: [{ kind: 'waves' }, { kind: 'fallen', keys: ['hive', 'nest'], boss: true }],
  },
  {
    key: 'neutral',
    name: t`中立`,
    color: '--trim-dim',
    res: [],
    builds: [],
    units: [],
    crowd: ALL_CROWD,
    build: 'none',
    terr: 'none',
    lead: 'brain',
    flow: false,
    camps: true,
    lose: [],
  },
  {
    key: 'ally',
    name: t`盟军`,
    color: '--k-unit',
    res: ['gold', 'wood'],
    builds: ['cc', 'barracks', 'house', 'tower', 'saw'],
    units: ['ranger'],
    crowd: [],
    build: 'site',
    terr: 'ring',
    lead: 'brain',
    flow: false,
    camps: false,
    lose: [{ kind: 'fallen', keys: ['cc'] }],
  },
];
export const FACTION_COUNT = FACTIONS.length;

export const RELATION = { ally: 0, enemy: 1, neutral: 2 } as const;
export type Relation = (typeof RELATION)[keyof typeof RELATION];

const { ally: A, enemy: E, neutral: N } = RELATION;
/** Row: one faction, column: the other; symmetric, fixed for a game (a map or world rule may swap the table).
 *  Neutral may still be fought (it fights back, design/faction-ai.md 4.7); allies never. */
export const RELATIONS: readonly (readonly Relation[])[] = [
  [A, E, N, A],
  [E, A, N, E],
  [N, N, A, N],
  [A, E, N, A],
];
