// Icon glyphs of the sky forge's machines and the towers of the arcane court.
import { o } from './glyph.ts';

/** The mouths of a rocket battery's two pods. */
const PODS = [5.5, 8.5, 17.5, 20.5].flatMap((x) => [9, 13].map((y) => o(x, y, 1))).join(' ');

export const MACHINE_GLYPHS = {
  'steam-plant': {
    d: 'M4 22V13H22V22Z M6 13V5H10V13 M14 13V8H17V13 M7 3Q9 1 12 2 M8 17H18 M8 19H18',
    f: 'M4 13H22V22H4Z',
  },
  'storm-reactor': { d: `${o(13, 12, 7)} M14 7L10 13H16L12 18 M4 23H22 M7 23L8 18 M19 23L18 18`, f: o(13, 12, 7) },
  'repair-station': { d: 'M3 22V9L13 4L23 9V22 M9 22V16H17V22 M13 8V14 M10 11H16', f: 'M3 9L13 4L23 9V22H3Z' },
  overloader: {
    d: 'M5 23H21 M7 23V17H19V23 M13 17L8 10L13 2L18 10Z M4 6L2 4 M22 6L24 4 M4 13H1 M22 13H25',
    f: 'M13 17L8 10L13 2L18 10Z',
  },
  'shock-pylon': { d: 'M8 23H18 M11 23L12 9H14L15 23 M9 9Q6 5 9 2 M17 9Q20 5 17 2 M10 5L13 7L12 4L16 6 M9 16H17' },
  'aegis-spire': {
    d: 'M2 21Q2 4 13 4Q24 4 24 21 M10 23L12 11H14L16 23Z M13 11V8 M5 21H8 M18 21H21',
    f: 'M2 21Q2 4 13 4Q24 4 24 21Z',
  },
  'arcane-well': {
    d: `M4 20H22L19 23H7Z M6 20Q4 14 9 13H17Q22 14 20 20 M13 2L16 7L13 12L10 7Z`,
    f: 'M13 2L16 7L13 12L10 7Z',
  },
  'frost-obelisk': {
    d: 'M8 23H18 M10 23L9 11L13 2L17 11L16 23 M9 11H17 M13 2V23 M5 8L8 10 M21 8L18 10',
    f: 'M9 11L13 2L17 11Z',
  },
  'storm-obelisk': {
    d: `M8 23H18 M11 23L12 11H14L15 23 ${o(13, 7, 4)} M14 4L11 7H15L12 10 M5 5L8 6 M21 5L18 6`,
    f: o(13, 7, 4),
  },
  'ember-obelisk': {
    d: 'M7 23H19L17 13H9Z M13 2Q18 6 17 10Q16 13 13 13Q10 13 9 10Q9 7 12 6Z M4 17H7 M19 17H22',
    f: 'M13 2Q18 6 17 10Q16 13 13 13Q10 13 9 10Q9 7 12 6Z',
  },
  'arcane-lance': { d: 'M6 23H20L18 17H8Z M8 17V12H16V17 M10 12L23 5L25 8L16 13 M22 3L25 5', f: 'M8 17V12H16V17Z' },
  'arcane-barrier': {
    d: 'M9 23H17L16 15H10Z M13 15V10 M3 20Q3 5 13 4Q23 5 23 20 M13 8L15 10L13 12L11 10Z',
    f: 'M3 20Q3 5 13 4Q23 5 23 20Z',
  },
  'doom-obelisk': {
    d: `M6 23H20 M8 23L11 12H15L18 23 ${o(13, 8, 3)} M13 1V3 M6 4L8 6 M20 4L18 6 M4 10H7 M22 10H19`,
    f: 'M8 23L11 12H15L18 23Z',
  },
  'mech-cannon': { d: 'M6 23H20L18 16H8Z M7 16V10H15V16 M15 12H24V14H15', f: 'M7 16V10H15V16Z' },
  'storm-gun': { d: 'M6 23H20L18 17H8Z M6 17V9H13V17 M13 9H24 M13 11.5H24 M13 14H24 M22 8V15', f: 'M6 17V9H13V17Z' },
  'sabot-gun': { d: 'M5 23H19L17 18H7Z M5 18V13H12V18 M12 14L25 7 M12 17L25 10 M22 7L24 11', f: 'M5 18V13H12V18Z' },
  'rocket-rack': {
    d: 'M7 23H19L17 18H9Z M5 18V6H15V18Z M15 8L21 8L24 9.5L21 11L15 11 M15 13L21 13L24 14.5L21 16L15 16',
    f: 'M5 18V6H15V18Z',
  },
  'thunder-spire': {
    d: `M7 23H19 M10 23L12 12H14L16 23 ${o(13, 8, 4)} M4 3L7 6L5 8L9 9 M22 3L19 6L21 8L17 9`,
    f: o(13, 8, 4),
  },
  'chain-spire': {
    d: `M8 23H18 M13 23V13 M13 17L6 11 M13 17L20 11 ${o(6, 9, 2.4)} ${o(13, 5, 2.4)} ${o(20, 9, 2.4)}`,
    f: `${o(6, 9, 2.4)} ${o(13, 5, 2.4)} ${o(20, 9, 2.4)}`,
  },
  'rail-lance': { d: 'M5 23H19L17 18H7Z M4 11H25 M4 15H25 M9 8V18 M14 9V17 M19 10V16', f: 'M4 11H25V15H4Z' },
  'rain-battery': {
    d: `M7 23H19L18 18H8Z M3 6H11V17H3Z M15 6H23V17H15Z ${PODS}`,
    f: 'M3 6H11V17H3Z M15 6H23V17H15Z',
  },
  'siege-launcher': {
    d: 'M4 23H22L20 18H6Z M8 18L16 3Q21 1 20 6L13 18 M10 14L6 14 M16 11L20 12',
    f: 'M8 18L16 3Q21 1 20 6L13 18Z',
  },
  'dragon-wrath': {
    d: 'M6 23H20L18 18H8Z M9 18V12H17V18 M17 13L25 13 M17 16L25 16 M10 12L2 3Q4 11 9 14 M14 12L12 2Q18 6 17 12',
    f: 'M9 18V12H17V18Z',
  },
} as const;
