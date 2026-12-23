// Icon glyphs of status effects (distinct shapes for stun, slow, burn, haste and dmg2x).
import { type Glyph, o } from './glyph.ts';

const STAR = 'M13 2 L14.5 6 L18.5 6 L15.3 8.5 L16.5 12.5 L13 10 L9.5 12.5 L10.7 8.5 L7.5 6 L11.5 6 Z';

export const STATUS_ICON = {
  ward: { d: 'M3 18 Q13 7 23 18 M8 13 A5 5 0 0 1 18 13 M13 2 V6 M4 6 L7 9 M22 6 L19 9', c: 'gold' },
  stun: { d: `${STAR} ${o(13, 18, 9, 3.5)} M4 18 Q9 13 13 18`, f: STAR, c: 'gold' },
  slow: { d: 'M4 20 H22 M6 15 Q13 11 20 15 M9 10 Q13 8 17 10 M13 3 V7 M10.5 5 L13 7 L15.5 5', c: 'q2' },
  burn: {
    d: 'M13 3 Q18 9 17 13 Q20 12 19 17 Q18 22 13 22 Q8 22 7 17 Q6 12 10 8 Q10 11 12 12 Q13 8 13 3 Z',
    c: 'ember',
  },
  haste: { d: 'M5 18 L13 6 L16 12 L21 8 L14 21 L11 15 Z', f: 'M5 18 L13 6 L16 12 L21 8 L14 21 L11 15 Z', c: 'gold' },
  dmg2x: { d: 'M4 21 L18 7 M14 5 H21 V12 M7 5 L21 19 M5 14 V21 H12', c: 'ember' },
  unpowered: { d: 'M15 2 L7 14 H12.5 L10.5 23 L19 11 H13.5 Z M3 5 L23 21', c: 'ember' },
  switchedOff: { d: `M13 3 V12 M8 6 A8.5 8.5 0 1 0 18 6` },
  overdrive: {
    d: 'M9 3 L4 13 H8 L6 22 L13 10 H9 Z M18 3 L13 13 H17 L15 22 L22 10 H18 Z',
    f: 'M9 3 L4 13 H8 L6 22 L13 10 H9 Z M18 3 L13 13 H17 L15 22 L22 10 H18 Z',
    c: 'q2',
  },
} as const satisfies Record<string, Glyph>;
