// Icon glyphs of status effects that have no skill or item glyph to reuse (data/status.ts names the rest).
import { type Glyph, o } from './glyph.ts';

const STAR = 'M13 2 L14.5 6 L18.5 6 L15.3 8.5 L16.5 12.5 L13 10 L9.5 12.5 L10.7 8.5 L7.5 6 L11.5 6 Z';

export const STATUS_ICON = {
  stun: { d: `${STAR} ${o(13, 18, 9, 3.5)} M4 18 Q9 13 13 18`, f: STAR, c: 'gold' },
  slow: { d: 'M4 20 H22 M6 15 Q13 11 20 15 M9 10 Q13 8 17 10 M13 3 V7 M10.5 5 L13 7 L15.5 5', c: 'q2' },
} as const satisfies Record<string, Glyph>;
