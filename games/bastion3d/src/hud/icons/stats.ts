// WC3 combat & attribute icons: distinct colour-coded glyphs for attack types, armor types and unit/building stats.
import type { ArmorType, AtkType } from '../../data/damage.ts';
import { BOOT, type Glyph, o, SHIELD } from './glyph.ts';

/** Distinct icon per WC3 attack type (hover reveals the full armor multiplier table). */
export const ATK_ICON = {
  // broadsword
  normal: {
    d: 'M20 4 L22 6 L10 18 L8 16 Z M6 14 L12 20 M7.5 18.5 L4 22',
    f: 'M20 4 L22 6 L10 18 L8 16 Z',
    c: 'bone',
  },
  // feathered piercing arrow
  pierce: {
    d: 'M5 21 L21 5 M14 5 H21 V12 M5 17 L9 21 M8 14 L12 18',
    f: 'M15 5 H21 V11 Z',
    c: 'wood',
  },
  // heavy siege warhammer / boulder
  siege: {
    d: 'M5 21 L14 12 M10 7 L15 2 L24 11 L19 16 Z M13 10 L16 13',
    f: 'M10 7 L15 2 L24 11 L19 16 Z',
    c: 'ember',
  },
  // arcane orb / wand
  magic: {
    d: `${o(16, 10, 5)} M12 14 L4 22 M16 2 V4 M22 10 H24 M20 5 L22 3`,
    f: o(16, 10, 5),
    c: 'q2',
  },
  // jagged chaos burst
  chaos: {
    d: 'M13 2 L15.5 9.5 L23 8 L17.5 13.5 L22 21 L14.5 17.5 L11 24 L10.5 16.5 L3 17 L8.5 11.5 L4 5 L11 8.5 Z',
    f: 'M13 2 L15.5 9.5 L23 8 L17.5 13.5 L22 21 L14.5 17.5 L11 24 L10.5 16.5 L3 17 L8.5 11.5 L4 5 L11 8.5 Z',
    c: 'q3',
  },
} as const satisfies Record<AtkType, Glyph>;

/** Distinct icon per WC3 armor type. */
export const ARMOR_ICON = {
  // light leather vest
  light: {
    d: 'M7 5 L10 4 L13 7 L16 4 L19 5 L21 11 L18 12 V22 H8 V12 L5 11 Z M13 7 V22',
    f: 'M7 5 L10 4 L13 7 L16 4 L19 5 L21 11 L18 12 V22 H8 V12 L5 11 Z',
    c: 'wood',
  },
  // riveted round buckler
  medium: {
    d: `${o(13, 13, 9)} ${o(13, 13, 3.2)} M13 4 V9.5 M13 16.5 V22 M4 13 H9.5 M16.5 13 H22`,
    f: o(13, 13, 9),
    c: 'k-unit',
  },
  // heavy plate shield
  heavy: {
    d: `${SHIELD} M13 4 V23 M5 11 H21`,
    f: SHIELD,
    c: 'gold',
  },
  // stone fortification wall
  fort: {
    d: 'M4 22 V8 H8 V11 H11 V8 H15 V11 H18 V8 H22 V22 Z M4 15 H22 M10 15 V22 M16 11 V15',
    f: 'M4 22 V8 H8 V11 H11 V8 H15 V11 H18 V8 H22 V22 Z',
    c: 'trim',
  },
  // crowned hero crest shield
  hero: {
    d: 'M6 9 H20 V15 Q20 20 13 23 Q6 20 6 15 Z M6 8 L8 3 L11 6 L13 2 L15 6 L18 3 L20 8',
    f: 'M6 9 H20 V15 Q20 20 13 23 Q6 20 6 15 Z',
    c: 'xp',
  },
} as const satisfies Record<ArmorType, Glyph>;

/** Compact attribute icons for the WC3-style selection chips. */
export const STAT_ICON = {
  range: { d: `${o(13, 13, 7)} M13 2 V7 M13 19 V24 M2 13 H7 M19 13 H24`, c: 'gold' },
  rate: { d: `${o(13, 13, 8.5)} M13 8 V13 L17 15.5`, f: o(13, 13, 8.5), c: 'bone' },
  speed: { d: `${BOOT} M3 9 H7 M2 13 H6`, f: BOOT, c: 'wood' },
  crit: {
    d: 'M13 2 L15.5 10.5 L24 13 L15.5 15.5 L13 24 L10.5 15.5 L2 13 L10.5 10.5 Z',
    f: 'M13 2 L15.5 10.5 L24 13 L15.5 15.5 L13 24 L10.5 15.5 L2 13 L10.5 10.5 Z',
    c: 'blood',
  },
  evade: { d: 'M4 9 Q10 5 16 9 T23 9 M4 15 Q10 11 16 15 T23 15 M7 20 H19', c: 'k-unit' },
  garrison: {
    d: 'M5 22 V7 L13 3 L21 7 V22 Z M10 22 V15 Q13 13 16 15 V22 M13 9 V11',
    f: 'M5 22 V7 L13 3 L21 7 V22 Z',
    c: 'k-unit',
  },
  mats: {
    d: 'M4 17 L9 10 H17 L22 17 Z M7 17 V21 H19 V17 M13 4 V8 M9 6 L11 8 M17 6 L15 8',
    f: 'M4 17 L9 10 H17 L22 17 Z',
    c: 'gold',
  },
  stone: {
    d: 'M13 3 L21 11 L13 23 L5 11 Z M5 11 H21 M13 3 L10 11 L13 23 L16 11 Z',
    f: 'M13 3 L21 11 L13 23 L5 11 Z',
    c: 'xp',
  },
  state: { d: 'M7 22 V4 M7 5 H19 L16 9.5 L19 14 H7', f: 'M7 5 H19 L16 9.5 L19 14 H7 Z', c: 'trim' },
  tree: {
    d: 'M13 3 L6 12 H10 L5 18 H21 L16 12 H20 Z M13 18 V23',
    f: 'M13 3 L6 12 H10 L5 18 H21 L16 12 H20 Z',
    c: 'wood',
  },
  sight: { d: `M2 13 Q13 4 24 13 Q13 22 2 13 Z ${o(13, 13, 3.5)}`, f: o(13, 13, 3.5), c: 'k-unit' },
  flame: {
    d: 'M13 2 Q19 9 18 15 A5.5 5.5 0 1 1 8 15 Q7 11 10 8 Q10 11 12 11 Q11 6 13 2 Z',
    f: 'M13 2 Q19 9 18 15 A5.5 5.5 0 1 1 8 15 Q7 11 10 8 Q10 11 12 11 Q11 6 13 2 Z',
    c: 'ember',
  },
  water: {
    d: 'M13 3 Q20 12 20 16 A7 7 0 1 1 6 16 Q6 12 13 3 Z',
    f: 'M13 3 Q20 12 20 16 A7 7 0 1 1 6 16 Q6 12 13 3 Z',
    c: 'q2',
  },
  splash: {
    d: `${o(13, 13, 4)} M13 2 V6 M13 20 V24 M2 13 H6 M20 13 H24 M5 5 L8 8 M18 18 L21 21 M21 5 L18 8 M8 18 L5 21`,
    f: o(13, 13, 4),
    c: 'ember',
  },
} as const satisfies Record<string, Glyph>;
