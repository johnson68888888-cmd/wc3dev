// Line icons for match controls and the hero's delegation toggle.
import { type Glyph, o } from './glyph.ts';

const speaker = 'M3 10 H7 L13 5 V21 L7 16 H3 Z';
export const CONTROL_ICON = {
  alert: { d: `M12 4 H14 L13.5 15 H12.5 Z ${o(13, 20, 1.4)}`, f: `M12 4 H14 L13.5 15 H12.5 Z ${o(13, 20, 1.4)}` },
  pause: { d: 'M8 5 H10 V21 H8 Z M16 5 H18 V21 H16 Z', f: 'M9 5 V21 M17 5 V21' },
  watch: { d: `M2 13 Q13 -2 24 13 Q13 28 2 13 Z ${o(13, 13, 4)}`, f: o(13, 13, 4) },
  sound: { d: `${speaker} M17 9 Q21 13 17 17 M20 6 Q27 13 20 20`, f: speaker },
  mute: { d: `${speaker} M4 3 L23 23`, f: speaker },
  full: { d: 'M4 10 V4 H10 M16 4 H22 V10 M22 16 V22 H16 M10 22 H4 V16' },
  messages: { d: 'M3 4 H23 V18 H13 L7 23 V18 H3 Z M7 9 H19 M7 13 H16' },
  pilot: {
    d: `${o(13, 13, 9)} M18 7 L15 15 L8 19 L11 11 Z M13 2 V5 M13 21 V24 M2 13 H5 M21 13 H24`,
    f: 'M18 7 L15 15 L11 11 Z',
  },
} as const satisfies Record<string, Glyph>;
