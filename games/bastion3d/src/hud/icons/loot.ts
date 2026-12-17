// Icon glyphs of named gear: legends, set pieces, hero artifacts and special gear (the blood blade, the soul box).
import type { ArtifactDef, HEROES, HeroKind } from '../../data/hero.ts';
import type { LegendKey } from '../../data/legend.ts';
import type { SetKey } from '../../data/sets.ts';
import { BOOT, BOW, BOW_FILL, CLOAK, type Glyph, HEART, o, SHIELD } from './glyph.ts';

const PLATE = 'M7 6 L13 9 L19 6 L22 10 L19 13 V23 H7 V13 L4 10 Z';
const STAR = 'M13 12 L14 14.5 L16.5 15 L14 15.5 L13 18 L12 15.5 L9.5 15 L12 14.5 Z';

export const LEGEND_ICON = {
  solar: { d: `${SHIELD} M7 9 L13 17 L18 9` },
  raven: { d: `${SHIELD} M8 9 L13 17 L18 9` },
  lion: { d: `${PLATE} M9 9 L13 17 L18 9` },
  wing: { d: `${BOOT} M10 9 L13 17 L18 9` },
  rampart: { d: `${BOOT} M11 9 L13 17 L18 9` },
  dusk: { d: `${BOOT} M12 9 L13 17 L18 9` },
  legate: { d: 'M4 20 V7 L13 3 L22 7 V20 L13 23 Z' + ' M13 9 L13 17 L18 9' },
  laurel: { d: 'M4 20 V7 L13 3 L22 7 V20 L13 23 Z' + ' M14 9 L13 17 L18 9' },
  dread: { d: 'M4 20 V7 L13 3 L22 7 V20 L13 23 Z' + ' M15 9 L13 17 L18 9' },
  rift: { d: `${BOOT} M10 15 L13 19 L16 15` },
  resolve: { d: `${STAR} M10 15 L13 19 L16 15` },
  cyclone: { d: `${HEART} M10 15 L13 19 L16 15` },
  mirror: { d: 'M3 23 L22 4 L17 14 L12 15 Z' + ' M10 15 L13 19 L16 15' },
  marrow: { d: 'M5 20 L3 5 L10 11 L13 3 L16 11 L23 5 L21 20 Z' + ' M10 15 L13 19 L16 15' },
  drake: { d: `${o(13, 13, 10)} M10 15 L13 19 L16 15` },
  quake: { d: 'M4 4 H22 V11 H4 Z M13 11 V20 M3 15 L7 18 L4 21 M23 15 L19 18 L22 21' },
  bastion: { d: `${SHIELD} M9 12 H17 M13 8 V16`, f: SHIELD },
  tempest: { d: 'M3 23 L20 6 M5 14 L12 21 M18 2 L12 9 H17 L9 18' },
  gale: { d: `${BOOT} M2 7 H9 M4 11 H11 M2 15 H8`, f: BOOT },
  rime: { d: 'M13 23 V16 M5 15 L13 17 L21 15 M9 16 V8 L13 2 L17 8 V16 M11 10 H15', c: 'frost' },
  glacier: { d: `${o(13, 15, 8)} M6 3 L10 8 M20 3 L16 8 M13 9 V21 M8 12 L18 18 M8 18 L18 12`, c: 'frost' },
  thunder: { d: `${BOW} M18 3 L13 13 H18 L13 23`, f: BOW_FILL },
  split: {
    d: 'M13 23 V5 M10 8 L13 5 L16 8 M13 23 L5 8 M4.5 11.5 L5 8 L8 9 M13 23 L21 8 M18 9 L21 8 L21.5 11.5',
  },
  ember: { d: `${HEART} M13 18 Q10 15 12 11 Q13 14 14 12 Q16 15 13 18`, f: HEART },
  corpse: {
    d: `${o(13, 17, 6)} ${o(13, 17, 3.5)} M13 3 V7 M6 5 L8.5 8 M20 5 L17.5 8 M3 11 H6 M23 11 H20`,
    f: o(13, 17, 6),
  },
  dawnplate: { d: `${PLATE} ${o(13, 16, 3)} M13 11 V12 M8 16 H9 M17 16 H18`, f: PLATE },
  cloak: { d: `${CLOAK} M8 7 Q13 10 18 7 ${STAR}`, f: CLOAK },
} as const satisfies Record<LegendKey, Glyph>;

const GREATHELM = 'M6 22 V9 Q6 3 13 3 Q20 3 20 9 V22 Z';
const FLAG = 'M6 4 H21 L18 9 L21 14 H6 Z';

/** Set pieces in data/sets.ts piece order. */
export const SET_ICON = {
  wind: [{ d: GREATHELM }, { d: FLAG }, { d: BOOT }],
  winter: [{ d: FLAG }, { d: BOOT }, { d: o(13, 13, 9) }],
  hunter: [
    { d: `${BOW} ${o(17, 13, 3.5)} M17 7 V9 M17 17 V19 M11 13 H13 M21 13 H23`, f: BOW_FILL },
    {
      d: `${o(8, 13, 4.5)} ${o(18, 13, 4.5)} M12.5 13 H13.5 M3.5 13 H2 M22.5 13 H24`,
      f: `${o(8, 13, 4.5)} ${o(18, 13, 4.5)}`,
    },
    { d: `${BOOT} M8 7 L11 9 L14 7 M6 19 H21`, f: BOOT },
  ],
  wall: [
    { d: `${GREATHELM} M6 12 H20 M9 15 H17 M13 15 V22`, f: GREATHELM },
    { d: `${o(13, 13, 9.5)} M8 17 V10 H10 V12 H12 V10 H14 V12 H16 V10 H18 V17 Z`, f: o(13, 13, 9.5) },
    { d: `M6 23 V2 ${FLAG} M10 11 V8 H12 V9 H14 V8 H16 V11 Z`, f: FLAG },
  ],
} as const satisfies Record<SetKey, readonly [Glyph, Glyph, Glyph]>;

/** Hero kinds that craft an artifact. */
export type ArtHero = { [K in HeroKind]: (typeof HEROES)[K] extends { artifact: ArtifactDef } ? K : never }[HeroKind];

export const ART_ICON = {
  /** 晨星之弓 */
  watcher: {
    d: `${BOW} M17 7 L18.5 11.5 L23 13 L18.5 14.5 L17 19 L15.5 14.5 L11 13 L15.5 11.5 Z`,
    f: 'M17 7 L18.5 11.5 L23 13 L18.5 14.5 L17 19 L15.5 14.5 L11 13 L15.5 11.5 Z',
  },
  /** 熔火壁垒 */
  iron: {
    d: `${SHIELD} M13 8 Q17 12 15.5 16.5 Q14.5 19.5 13 19.5 Q11.5 19.5 10.5 16.5 Q9 12 13 8 Z M8 8 H10 M16 8 H18`,
    f: 'M13 8 Q17 12 15.5 16.5 Q14.5 19.5 13 19.5 Q11.5 19.5 10.5 16.5 Q9 12 13 8 Z',
    c: 'ember',
  },
  /** 炎魔战刃 */
  blademaster: {
    d: 'M4 22 L8 18 M6 16 L10 20 M9 17 L21 5 L23 3 L19 9 Z M14 14 Q18 11 19 16 Q15 18 14 14 Z',
    f: 'M14 14 Q18 11 19 16 Q15 18 14 14 Z',
    c: 'ember',
  },
  /** 霜誓之冠 */
  lichking: {
    d: 'M5 20 V10 L8 4 L11 9 L13 2 L15 9 L18 4 L21 10 V20 Z M11 13 L13 10 L15 13 L13 16 Z',
    f: 'M5 20 V10 L8 4 L11 9 L13 2 L15 9 L18 4 L21 10 V20 Z',
    c: 'frost',
  },
} as const satisfies Record<ArtHero, Glyph>;

const CHEST = 'M4 12 H22 V22 H4 Z';

/** Special gear by codex id (codex.ts). */
export const SPECIAL_ICON = {
  blade: {
    d: 'M4 22 L7 19 M6 16 L10 20 M8 18 L20 6 L22 4 L20 8 Z M19 14 Q22 18 19 21 Q16 18 19 14 Z',
    f: 'M19 14 Q22 18 19 21 Q16 18 19 14 Z',
    c: 'blood',
  },
  box: { d: `${CHEST} M4 12 L6 8 H20 L22 12 M13 14 V18 M10 6 Q9 3 11 2 M16 6 Q17 3 15 2`, f: CHEST },
} as const satisfies Record<'blade' | 'box', Glyph>;
