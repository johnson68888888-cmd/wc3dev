// Glyphs of the arcane court, by the army's names: a hat, a staff or a sign each. And of the sunken court.
import type { Glyph } from './glyph.ts';

export const MAGE_GLYPHS = {
  'flame-adept': { d: 'M13 24V14 M13 14Q7 11 10 6Q12 8 13 2Q18 7 16 11Q15 13 13 14' },
  'storm-adept': { d: 'M15 2L7 14H13L10 24L20 11H14Z' },
  'frost-adept': { d: 'M13 2V24 M4 7L22 19 M22 7L4 19 M10 4L13 7L16 4 M10 22L13 19L16 22' },
  'star-archer': { d: 'M7 3Q21 13 7 23 M7 3V23 M3 13H23 M19 9L23 13L19 17' },
  'rune-guard': { d: 'M4 5L13 2L22 5V14Q20 21 13 24Q6 21 4 14Z M13 8L17 13L13 18L9 13Z' },
  'dawn-sister': { d: 'M5 20H21 M7 20Q7 9 13 9Q19 9 19 20 M13 6V2 M6 9L3 6 M20 9L23 6' },
  'pyre-magister': { d: 'M13 24V9 M13 12Q4 13 2 4Q9 5 13 12Q17 5 24 4Q22 13 13 12 M10 20L13 17L16 20' },
  'frost-saint': { d: 'M4 21L6 7L10 13L13 3L16 13L20 7L22 21Z M8 17H18' },
  'star-archon': { d: 'M6 23V8L13 2L20 8V23H15V15H11V23Z M13 6V11 M10.5 8.5H15.5' },
  'thunder-arbiter': { d: 'M13 2V9 M5 6H21 M5 6L2 13H8Z M21 6L18 13H24Z M14 9L9 17H13L11 24L18 15H14Z' },
  'time-weaver': { d: 'M6 3H20L13 13L20 23H6L13 13Z M9 20Q13 16 17 20' },
  'arcane-lord': { d: 'M2 19Q13 14 24 19Q13 24 2 19 M7 17L14 2Q17 5 21 6L18 8L19 17 M11 12L15 12' },
  'arcane-goddess': { d: 'M13 6Q8 2 2 5V20Q8 17 13 21Q18 17 24 20V5Q18 2 13 6V21 M6 10H9 M17 10H20' },
  'arcane-empress': {
    d: 'M13 6A7 7 0 1 0 13 20A7 7 0 1 0 13 6 M13 1V4 M13 22V25 M1 13H4 M22 13H25 M5 5L7 7 M21 5L19 7',
  },
} as const satisfies Record<string, Glyph>;
export const TIDE_GLYPHS = {
  'drowned-guard': { d: 'M5 9L9 3H17L21 9V16L17 23H9L5 16Z M9 12H17 M13 12V19' },
  'tide-priest': { d: 'M13 24V11 M13 11Q6 9 9 4Q13 1 16 5Q17 8 13 8 M6 16Q13 13 20 16' },
  'ray-hunter': { d: 'M4 23L21 5 M15 4L23 3L22 11Z M5 7Q11 9 12 15' },
  'reef-pincer': {
    d: 'M10 13Q1 11 3 3L7 7L10 3Q13 8 10 13 M16 13Q25 11 23 3L19 7L16 3Q13 8 16 13 M8 16Q13 12 18 16V21Q13 24 8 21Z',
  },
  'scarlet-veil': { d: 'M4 13Q4 3 13 3Q22 3 22 13Z M7 13Q5 18 8 23 M13 13Q11 18 13 24 M19 13Q21 18 18 23' },
} as const satisfies Record<string, Glyph>;
