// Fallback vector glyphs for each distinct zombie / boss portrait (`foe:<key>`); primary art lives in art.ts.
import { type Glyph, o } from './glyph.ts';

const SKULL = 'M6 13 A7 7 0 1 1 20 13 V17 L17 18 V22 H9 V18 L6 17 Z';

/** Per-monster portrait icons for the selection panel and boss bar. */
export const FOE_ICON = {
  witch: { d: SKULL, f: SKULL, c: 'blood' },
  spitter: { d: SKULL, f: SKULL, c: 'blood' },
  breaker: { d: SKULL, f: SKULL, c: 'blood' },
  walker: { d: `${SKULL} M11 22 V19.5 M15 22 V19.5 ${o(10, 12.5, 1.6)} ${o(16, 12.5, 1.6)}`, f: SKULL, c: 'blood' },
  runner: { d: `${SKULL} M4 9 L8 12 M22 9 L18 12 ${o(10, 13, 1.8)} ${o(16, 13, 1.8)}`, f: SKULL, c: 'blood' },
  fat: { d: `${o(13, 14, 9)} ${o(9, 11, 2)} ${o(17, 11, 2)} M9 18 Q13 15 17 18`, f: o(13, 14, 9), c: 'wood' },
  coat: { d: `${SKULL} M3 9 H23 M6 9 L7 2 H19 L20 9`, f: SKULL, c: 'bone' },
  father: { d: `${SKULL} M4 2 L7 8 M22 2 L19 8 M4 9 L1 18 M22 9 L25 18`, f: SKULL, c: 'blood' },
  king: {
    d: `${SKULL} M5 8 L2 2 L9 6 M21 8 L24 2 L17 6 M10 5 L13 2 L16 5`,
    f: SKULL,
    c: 'ember',
  },
  elite: { d: `${SKULL} M8 6 L6 2 M13 5 V1 M18 6 L20 2 M4 19 L9 14 M22 19 L17 14`, f: SKULL, c: 'blood' },
  champion: {
    d: `${o(13, 14, 8)} M6 9 Q3 3 9 5 M20 9 Q23 3 17 5 M10 16 H16`,
    f: o(13, 14, 8),
    c: 'hp-high',
  },
  bloat: {
    d: `${o(13, 14, 8.5)} ${o(9, 12, 2.5)} ${o(16, 16, 2.8)} ${o(16, 10, 1.8)}`,
    f: o(13, 14, 8.5),
    c: 'hp-high',
  },
  ram: {
    d: 'M3 16 L23 10 M3 19 L23 13 M19 8 L24 10 L21 15 M7 8 H16 V13 H7 Z',
    f: 'M3 16 L23 10 V13 L3 19 Z',
    c: 'ember',
  },
  leader: {
    d: `${SKULL} M7 6 L9 2 L13 5 L17 2 L19 6 M20 18 L23 12`,
    f: SKULL,
    c: 'blood',
  },
} as const satisfies Record<string, Glyph>;
