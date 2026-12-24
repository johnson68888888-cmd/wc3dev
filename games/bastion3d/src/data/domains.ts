// The neutral powers' domains: whoever belongs to one power stands together, its lord deepest in. Which map has which
// is in its layer (map-layer.ts `domains`); where a domain lies on a map: world/domain-plan.ts.
import { t } from '../i18n/t.ts';
import { CALDERA } from './caldera.ts';
import type { FrontierSite, Wildlife } from './frontier.ts';
import { STAG } from './lords.ts';

export type DomainId = 'canyon' | 'grove' | 'court' | 'sky';
/** Who stands where: degrees round the middle (0 is farthest from the player's base, clockwise from above) and the
 *  share of the radius. The ground found nearest to that is taken. */
type Post<K extends string> = readonly [key: K, turn: number, out: number];
interface DomainDef {
  readonly name: string;
  readonly master: string;
  /** Metres from its middle to its border. */
  readonly r: number;
  /** On the minimap, 0 to 255 each. */
  readonly colour: readonly [r: number, g: number, b: number];
  /** Its landmarks, the wide ones first. */
  readonly sites: readonly Post<FrontierSite>[];
  /** The lord, where he sleeps in the open and not at a palace's door. */
  readonly lord?: Post<string>;
  readonly packs: readonly Post<Wildlife>[];
  /** What a small map has room for: an outlying corner of it, and no lord. */
  readonly march?: Pick<DomainDef, 'r' | 'sites' | 'packs'>;
}
export const DOMAIN: Readonly<Record<DomainId, DomainDef>> = {
  canyon: {
    name: t`熔岩峡谷`,
    master: t`焚山之主`,
    r: 44,
    colour: [255, 116, 52],
    sites: [
      ['iron-mine', 82, 0.6],
      ['lost-fort', -82, 0.66],
      ['mercenary-hall', 180, 0.22],
      ['gem-mine', -32, 0.74],
    ],
    lord: [CALDERA, 12, 0.66],
    packs: [
      ['stone-warden', -128, 0.62],
      ['ogre', 128, 0.72],
      ['bear', 178, 0.8],
      ['wolf', -160, 0.84],
    ],
    march: {
      r: 24,
      sites: [
        ['lost-fort', 0, 0.36],
        ['gem-mine', 120, 0.62],
      ],
      packs: [
        ['wolf', -120, 0.7],
        ['bear', 180, 0.7],
      ],
    },
  },
  grove: {
    name: t`荆棘古林`,
    master: t`荆冠鹿王`,
    r: 42,
    colour: [112, 214, 84],
    sites: [
      ['resin-works', 84, 0.62],
      ['forest-depot', -84, 0.62],
      ['warden-lodge', 180, 0.3],
    ],
    lord: [STAG, 0, 0.62],
    packs: [
      ['tomb-oak', 44, 0.8],
      ['iron-stag-beetle', -44, 0.82],
      ['tusk-boar', 150, 0.8],
      ['web-spider', -150, 0.8],
    ],
    march: {
      r: 24,
      sites: [
        ['forest-depot', 0, 0.36],
        ['resin-works', 120, 0.62],
      ],
      packs: [
        ['tusk-boar', -120, 0.7],
        ['web-spider', 180, 0.7],
      ],
    },
  },
  court: {
    name: t`沉没王庭`,
    master: t`深渊女帝`,
    r: 42,
    colour: [70, 168, 240],
    sites: [
      ['court-palace', 0, 0.54],
      ['court-spring', 100, 0.66],
      ['court-vault', -100, 0.66],
      ['court-temple', 172, 0.6],
      ['court-stele', -146, 0.8],
    ],
    packs: [],
  },
  sky: {
    name: t`苍穹神庭`,
    master: t`苍翼龙皇`,
    r: 51,
    colour: [250, 212, 110],
    sites: [
      ['sky-palace', 0, 0.57],
      ['sky-works', -78, 0.62],
      ['sky-vault', 76, 0.64],
      ['sky-hive', 148, 0.68],
      ['sky-shrine', -146, 0.7],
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
  /** Points for standing on its own side of the map, so that the domains lie all round it. */
  side: 12,
  /** Nobody founds a capital nearer than this. */
  found: 20,
  /** Half the width of the ways cut through its woods. */
  trail: 3.5,
} as const;
/** A domain on the minimap: opacity of its ground and border (0 to 255), the border's width in cells, and its name
 *  (bone once known, dim before) over a dark edge. */
export const DOMAIN_INK = {
  fill: 74,
  edge: 220,
  edgeCells: 2,
  font: '900 12px "Noto Serif SC", serif',
  ink: '#ece3d0',
  dim: '#9d9384',
  shade: 'rgba(0,0,0,0.8)',
} as const;
