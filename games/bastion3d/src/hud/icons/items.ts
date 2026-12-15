// Icon glyphs of shop items, gear bases, soul stones and curses.
import type { GearKey } from '../../data/affixes.ts';
import type { CurseKey } from '../../data/curses.ts';
import type { ItemKey } from '../../data/items.ts';
import type { StoneKey } from '../../data/stones.ts';
import { BOOT, BOW, BOW_FILL, CLOAK, type Glyph, o } from './glyph.ts';

const ARMOR = 'M8 4 L13 7 L18 4 L22 8 L19 11 V22 H7 V11 L4 8 Z';
const POTION = 'M11 9 L6 17 Q5 22 10 22 H16 Q21 22 20 17 L15 9 Z';

export const ITEM_ICON = {
  sword: { d: 'M4 22 L16 10 M14 6 L20 6 L20 12 M12 14 L8 10 M6 18 L8 20' },
  armor: { d: `${ARMOR} M13 7 V22 M7 15 H19`, f: ARMOR },
  boots: { d: `${BOOT} M8 9 H14 M3 10 H6 M2 14 H6`, f: BOOT },
  scope: { d: `${o(13, 15, 5)} ${o(13, 15, 1.5)} M13 3 V7 M9 5 L13 3 L17 5`, f: o(13, 15, 5) },
  gloves: {
    d: 'M7 22 V12 V6 Q8.5 4.5 10 6 V11 V4 Q11.5 2.5 13 4 V11 V5 Q14.5 3.5 16 5 V13 L19 10 Q21 10 20 13 L16 20 V22',
  },
  blade: {
    d: 'M4 8 Q13 14 22 8 M13 11 V23 M11 21 H15 M13 3 L14.5 6.5 L18 7 L14.5 7.5 L13 11 L11.5 7.5 L8 7 L11.5 6.5 Z',
    f: 'M13 3 L14.5 6.5 L18 7 L14.5 7.5 L13 11 L11.5 7.5 L8 7 L11.5 6.5 Z',
  },
  cloak: { d: `${CLOAK} M8 7 Q13 10 18 7 M13 10 V22`, f: CLOAK },
  potion: { d: 'M10 3 H16 M11 3 V9 L6 17 Q5 22 10 22 H16 Q21 22 20 17 L15 9 V3 M8 15 H18', f: POTION, c: 'blood' },
  frostOrb: { d: `${o(13, 13, 8)} M13 5 V21 M5 13 H21 M8 8 L18 18 M18 8 L8 18`, f: o(13, 13, 4), c: 'q2' },
  vampMask: {
    d: 'M5 8 Q13 3 21 8 V16 Q13 23 5 16 Z M9 11 H11 M15 11 H17 M9 17 L11 19 L13 17 L15 19 L17 17',
    c: 'blood',
  },
  scrollHaste: { d: 'M6 5 H20 V21 H6 Z M4 7 H6 M20 19 H22 M9 15 L13 9 L15 13 L18 10', c: 'gold' },
  scrollTp: { d: `M6 5 H20 V21 H6 Z ${o(13, 13, 4)}`, f: o(13, 13, 2), c: 'xp' },
} as const satisfies Record<ItemKey, Glyph>;

const MAIL = 'M7 4 L10 3 Q13 6 16 3 L19 4 L23 10 L20 12 L19 9 V23 H7 V9 L6 12 L3 10 Z';
const HELM = 'M5 20 V13 Q5 4 13 4 Q21 4 21 13 V20 L17 22 V14 H9 V22 Z';
const QUIVER = 'M9 9 H17 L16 23 H10 Z';
const GREAVES = 'M5 3 H11 V19 L12 23 H4 L5 19 Z M15 3 H21 V19 L22 23 H14 L15 19 Z';

/** Dropped gear by base (a set piece, a legend or special gear draws its own, loot.ts). */
export const GEAR_ICON = {
  hammer: { d: 'M4 4 H22 V11 H4 Z M12 11 V23 H14 V11' },
  longsword: { d: 'M4 22 L9 17 M5 13 L13 21 M7 15 L20 3 H23 V6 L11 19' },
  greatsword: { d: 'M13 23 V16 M5 15 L13 17 L21 15 M9 16 V8 L13 2 L17 8 V16' },
  bow: { d: `${BOW} M10 11 V15`, f: BOW_FILL },
  crossbow: { d: 'M4 9 Q13 3 22 9 M13 6 V23 M4 9 L13 15 L22 9 M11 19 H15', f: 'M4 9 Q13 3 22 9 L13 15 Z' },
  mail: { d: `${MAIL} M9 13 H17 M9 17 H17 M9 21 H17`, f: MAIL },
  shield: {
    d: `${o(13, 13, 9.5)} ${o(13, 13, 3)} M13 3.5 V10 M13 16 V22.5 M3.5 13 H10 M16 13 H22.5`,
    f: o(13, 13, 9.5),
  },
  helm: { d: `${HELM} M13 4 V18`, f: HELM },
  amulet: { d: `M6 3 Q13 13 20 3 ${o(13, 17, 5)} M13 14 L15.5 17 L13 20 L10.5 17 Z`, f: o(13, 17, 5) },
  ring: { d: `${o(13, 16, 7)} ${o(13, 16, 4.5)} M10 9 L13 4 L16 9 Z`, f: 'M10 9 L13 4 L16 9 Z' },
  boots: ITEM_ICON.boots,
  quiver: { d: `${QUIVER} M11 9 L9 3 M13 9 V2 M15 9 L17 3 M10 14 H16`, f: QUIVER },
  greaves: { d: `${GREAVES} M5 9 H11 M15 9 H21`, f: GREAVES },
} as const satisfies Record<GearKey, Glyph>;

const GEM = 'M8 5 H18 L22 10 L13 23 L4 10 Z';
const gem = (c: Glyph['c']): Glyph => ({ d: `${GEM} M4 10 H22 M10 5 L9 10 L13 23 M16 5 L17 10 L13 23`, f: GEM, c });

/** Soul stones: one cut, told apart by colour. */
export const STONE_ICON = {
  fire: gem('ember'),
  life: gem('hp-high'),
  iron: gem('bone'),
  swift: gem('q2'),
  hawk: gem('gold'),
} as const satisfies Record<StoneKey, Glyph>;

const DROP = 'M13 3 Q20 12 20 16 A7 7 0 0 1 6 16 Q6 12 13 3 Z';
const DROPS = 'M10 3 Q15 9 15 13 A5 5 0 0 1 5 13 Q5 9 10 3 Z M18 11 Q22 16 22 18 A4 4 0 0 1 14 18 Q14 16 18 11 Z';

export const CURSE_ICON = {
  /** no healing: a struck-out drop */
  thirst: { d: `${DROP} M4 22 L22 4`, f: DROP, c: 'blood' },
  /** health drains: dripping drops */
  bleed: { d: DROPS, f: DROPS, c: 'blood' },
} as const satisfies Record<CurseKey, Glyph>;
