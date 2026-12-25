// The neutral powers' domains: whoever belongs to one power stands together, its lord deepest in. Which map has which
// is in its layer (map-layer.ts `domains`); where a domain lies on a map: world/domain-plan.ts.
import { t } from '../i18n/t.ts';
import { CALDERA } from './caldera.ts';
import type { FrontierSite, Wildlife } from './frontier.ts';
import { STAG } from './lords.ts';

export type DomainId = 'canyon' | 'grove' | 'court' | 'sky' | 'arcane';
/** Who stands where, as on a plan of the camp: metres across and metres towards its gate from the middle, and quarter
 *  turns of a building's front (0: towards the gate, 1: towards the right, 3: the left). The plan as a whole is turned
 *  so that the gate looks towards the player's base. */
type Post<K extends string> = readonly [key: K, across: number, ahead: number];
type House = readonly [key: FrontierSite, across: number, ahead: number, turn: 0 | 1 | 2 | 3];
interface DomainDef {
  readonly name: string;
  readonly master: string;
  /** Metres from its middle to its border. */
  readonly r: number;
  /** On the minimap, 0 to 255 each. */
  readonly colour: readonly [r: number, g: number, b: number];
  /** The great house at the back, the others down both sides of the yard, facing each other. */
  readonly sites: readonly House[];
  /** The lord, where he sleeps in the open and not at a palace's door. */
  readonly lord?: Post<string>;
  /** They keep the gate. */
  readonly packs: readonly Post<Wildlife>[];
  /** What a small map has room for: an outlying corner of it, and no lord. */
  readonly march?: Pick<DomainDef, 'r' | 'sites' | 'packs'>;
}
export const DOMAIN: Readonly<Record<DomainId, DomainDef>> = {
  canyon: {
    name: t`熔岩峡谷`,
    master: t`焚山之主`,
    r: 34,
    colour: [255, 116, 52],
    sites: [
      ['lost-fort', 0, -21, 0],
      ['iron-mine', -23, -7, 1],
      ['gem-mine', 22, -7, 3],
      ['mercenary-hall', -21, 13, 1],
    ],
    lord: [CALDERA, 0, -2],
    packs: [
      ['stone-warden', 21, 9],
      ['ogre', 16, 20],
      ['bear', -9, 27],
      ['wolf', 7, 28],
    ],
    march: {
      r: 21,
      sites: [
        ['lost-fort', -7, -6, 0],
        ['gem-mine', 9, -5, 0],
      ],
      packs: [
        ['wolf', 8, 12],
        ['bear', -7, 13],
      ],
    },
  },
  grove: {
    name: t`荆棘古林`,
    master: t`荆冠鹿王`,
    r: 34,
    colour: [112, 214, 84],
    sites: [
      ['warden-lodge', 0, -21, 0],
      ['resin-works', -22, -5, 1],
      ['forest-depot', 22, -5, 3],
    ],
    lord: [STAG, 0, -2],
    packs: [
      ['tomb-oak', 20, 13],
      ['iron-stag-beetle', -20, 13],
      ['tusk-boar', -9, 26],
      ['web-spider', 9, 26],
    ],
    march: {
      r: 21,
      sites: [
        ['forest-depot', -7, -6, 0],
        ['resin-works', 8, -6, 0],
      ],
      packs: [
        ['tusk-boar', -7, 13],
        ['web-spider', 8, 13],
      ],
    },
  },
  court: {
    name: t`沉没王庭`,
    master: t`深渊女帝`,
    r: 32,
    colour: [70, 168, 240],
    sites: [
      ['court-palace', 0, -17, 0],
      ['court-temple', -20, -4, 1],
      ['court-spring', 20, -4, 3],
      ['court-vault', -19, 15, 1],
      ['court-stele', 18, 15, 3],
    ],
    packs: [],
  },
  sky: {
    name: t`苍穹神庭`,
    master: t`苍翼龙皇`,
    r: 36,
    colour: [250, 212, 110],
    sites: [
      ['sky-palace', 0, -20, 0],
      ['sky-works', -23, -4, 1],
      ['sky-vault', 23, -4, 3],
      ['sky-hive', -22, 16, 1],
      ['sky-shrine', 22, 16, 3],
    ],
    packs: [],
  },
  arcane: {
    name: t`万象奥庭`,
    master: t`万法之主`,
    r: 38,
    colour: [176, 120, 250],
    sites: [
      ['arcane-palace', 0, -21, 0],
      ['arcane-college', -24, -10, 1],
      ['arcane-altar', 24, -10, 3],
      ['arcane-mine', -24, 12, 1],
      ['arcane-library', 24, 12, 3],
      ['arcane-portal', 14, 27, 3],
    ],
    packs: [],
  },
};
export const DOMAIN_IDS = Object.keys(DOMAIN) as DomainId[];
/** Drawn for a map of the player's own that has room for two. */
export const COMMON_DOMAINS = ['canyon', 'grove', 'court'] as const satisfies readonly DomainId[];
/** Metres a domain keeps from other things (from its border): the player's base, his ally, the horde's hive, a road of
 *  its waves, a gorge, the sea, the map's edge, another domain. */
export const DOMAIN_GAP = {
  base: 34,
  ally: 14,
  hive: 16,
  road: 11,
  pass: 8,
  sea: 6,
  edge: 5,
  other: 8,
  /** Points a spot loses per metre that it reaches into the highest ground. */
  peak: 0.6,
  /** Beyond this much room more is not better. */
  enough: 14,
  /** Metres the base wants to itself on the vast map, and points lost per metre short of them. */
  open: 97,
  near: 0.3,
  /** Points for standing on its own side of the map, so that the domains lie all round it. */
  side: 12,
  /** Nobody founds a capital nearer than this. */
  found: 20,
  /** Metres of its rim that keep their woods, and half the width of the way cut from its gate to open country. */
  rim: 2,
  trail: 4.5,
} as const;
/** A domain on the minimap: opacity of its ground and border (0 to 255), the border's width in cells, and its name
 *  (bone once known, dim before, gold once won) over a dark edge. */
export const DOMAIN_INK = {
  fill: 74,
  edge: 220,
  edgeCells: 2,
  font: '900 12px "Noto Serif SC", serif',
  ink: '#ece3d0',
  dim: '#9d9384',
  won: '#ffdd00',
  shade: 'rgba(0,0,0,0.8)',
} as const;
