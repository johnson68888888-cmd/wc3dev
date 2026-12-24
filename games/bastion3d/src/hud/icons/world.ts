// Icon glyphs of buildings, units (heroes too), the zombie, orders, card actions and top-bar resources.

import type { BuildingKey } from '../../data/buildings.ts';
import { COLONY_KEYS, type ColonyKey } from '../../data/horde-sites.ts';
import type { UnitKey } from '../../data/units.ts';
import { CRADLE_ICONS, FIENDS } from './fiends.ts';
import { type Glyph, o } from './glyph.ts';

const HELM = 'M6 4 H20 V14 Q20 20 13 23 Q6 20 6 14 Z';
const HOLD = 'M13 3 L21 6 V12 C21 17 17.5 20.5 13 23 C8.5 20.5 5 17 5 12 V6 Z';
const ZOMBIE = 'M6 13 A7 7 0 1 1 20 13 V17 L17 18 V22 H9 V18 L6 17 Z';

/** The mouths of a rocket battery's two pods. */
const PODS = [5.5, 8.5, 17.5, 20.5].flatMap((x) => [9, 13].map((y) => o(x, y, 1))).join(' ');

export const WORLD_ICON = {
  ...(Object.fromEntries(COLONY_KEYS.map((k) => [k, { d: ZOMBIE }])) as Record<ColonyKey, Glyph>),
  ...CRADLE_ICONS,
  hive: {
    d: 'M3 22 Q5 10 13 8 Q21 10 23 22 Z M8 22 Q9 14 13 13 Q17 14 18 22 M13 8 V4 M9 9 L7 5 M17 9 L19 5',
    f: 'M3 22 Q5 10 13 8 Q21 10 23 22 Z',
  },
  nest: {
    d: 'M4 22 Q6 12 13 11 Q20 12 22 22 Z M9 22 Q10 17 13 16 Q16 17 17 22',
    f: 'M4 22 Q6 12 13 11 Q20 12 22 22 Z',
  },
  spike: { d: 'M11 22 L13 3 L15 22 Z M8 22 L9.5 12 L11 22 M15 22 L16.5 12 L18 22', f: 'M11 22 L13 3 L15 22 Z' },
  pool: {
    d: 'M3 16 Q13 8 23 16 Q13 24 3 16 Z M7 16 Q13 12 19 16 Q13 20 7 16 Z M6 13 L5 9 M20 13 L21 9 M13 11 V7',
    f: 'M7 16 Q13 12 19 16 Q13 20 7 16 Z',
  },
  cc: {
    d: 'M5 22 V10 H8 V7 H11 V10 H15 V7 H18 V10 H21 V22 Z M11 22 V17 Q13 15 15 17 V22 M13 7 V2 L17 3.5 L13 5',
    f: 'M5 22 V10 H8 V7 H11 V10 H15 V7 H18 V10 H21 V22 Z',
  },
  warehouse: {
    d: 'M2 11 L13 4 L24 11 M5 10 V22 H21 V10 M9 22 V13 H17 V22 M9 14 L17 21 M17 14 L9 21',
    f: 'M5 10 L13 5 L21 10 V22 H5 Z',
  },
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
  house: { d: 'M4 14 L13 6 L22 14 M7 12 V21 H19 V12 M11 21 V16 H15 V21', f: 'M7 12 L13 6.6 L19 12 V21 H7 Z' },
  saw: {
    d: `${o(13, 14, 6)} M13 8 V5 M13 23 V20 M7 14 H4 M22 14 H19 M9 10 L7 8 M17 18 L19 20 M17 10 L19 8 M9 18 L7 20`,
    f: o(13, 14, 6),
  },
  wall: {
    d: 'M5 22 V9 L7 6 L9 9 V22 M11 22 V8 L13 5 L15 8 V22 M17 22 V9 L19 6 L21 9 V22 M4 13 H22 M4 18 H22',
    f: 'M5 22 V9 L7 6 L9 9 V22 Z M11 22 V8 L13 5 L15 8 V22 Z M17 22 V9 L19 6 L21 9 V22 Z',
  },
  gate: {
    d: 'M3 22 V6 H8 V10 H18 V6 H23 V22 H17 V16 Q13 10 9 16 V22 Z M10 17 H16 M12 15 V21 M14 15 V21',
    f: 'M3 6 H8 V22 H3 Z M18 6 H23 V22 H18 Z',
  },
  frost: {
    d: 'M7 23 L9 13 H17 L19 23 Z M13 2 V13 M8 5 L18 11 M8 11 L18 5 M10 3 L13 6 L16 3',
    f: 'M8 13 H18 L20 22 H6 Z',
  },
  swall: {
    d: 'M4 22 V9 H7 V12 H11 V9 H15 V12 H19 V9 H22 V22 Z M4 16 H22 M10 16 V22 M16 12 V16',
    f: 'M4 22 V9 H7 V12 H11 V9 H15 V12 H19 V9 H22 V22 Z',
  },
  tower: { d: 'M8 22 L10 10 M18 22 L16 10 M7 10 H19 V6 H7 Z M9 6 L13 2 L17 6 M9 16 H17', f: 'M7 10 H19 V6 H7 Z' },
  ballista: {
    d: 'M4 21 H22 M8 21 V17 H18 V21 M5 10 Q13 16 21 10 M13 17 V8 M13 5 L13 8 M11 7 L13 4 L15 7',
    f: 'M8 21 V17 H18 V21 Z',
  },
  // a cocked throwing arm on a wheeled frame, a stone in the sling
  catapult: {
    d: [
      'M3 19 H23 M6 19 L11 12 L16 19 M11 12 L21 6 M11 12 L6 14',
      o(7.5, 21, 1.8),
      o(18.5, 21, 1.8),
      o(21.5, 4.5, 2),
    ].join(' '),
    f: o(21.5, 4.5, 2),
  },
  mercenaryCamp: { d: 'M2 21L6 10L13 4L20 10L24 21ZM9 21L13 12L17 21M13 4V1L20 3L13 5' },
  lordAltar: { d: 'M2 23H24M5 20H21M3 9L13 17L23 9ZM6 9V4L10 7L13 2L16 7L20 4V9' },
  barracks: {
    d: 'M4 21 V12 L13 6 L22 12 V21 Z M10 21 V16 H16 V21 M20 6 V2 L24 4 L20 6',
    f: 'M4 21 V12 L13 6 L22 12 V21 Z',
  },
  shop: {
    d: 'M3 10 L6 4 H20 L23 10 Z M3 10 Q6 13 9.5 10 Q13 13 16.5 10 Q20 13 23 10 M5 12 V22 H21 V12 M9 22 V16 H17 V22',
    f: 'M3 10 L6 4 H20 L23 10 Z',
  },
  altar: {
    d: 'M4 22 H22 M6 22 V18 H20 V22 M8 18 V14 H18 V18 M13 14 V10 M10.5 7 Q13 2 15.5 7 Q13 11 10.5 7',
    f: 'M10.5 7 Q13 2 15.5 7 Q13 11 10.5 7 Z',
  },
  // a tall open lattice tower: braced legs, railed platform, pennant
  lookout: {
    d: [
      'M9 23 L11 10 M17 23 L15 10 M9.5 19 L16 14 M10 14 L16.5 19',
      'M8 10 H18 M8 10 V6 M18 10 V6 M8 7 H18 M13 7 V2 L18 3.5 L13 5',
    ].join(' '),
    f: 'M13 2 L18 3.5 L13 5 Z',
  },
  // a stone well under a little roof: posts, windlass, bucket on its rope
  well: {
    d: [
      'M6 15 V22 H20 V15 M6 18.5 H20 M10 15 V18.5 M16 15 V18.5 M13 18.5 V22',
      o(13, 15, 7, 2),
      'M7 14 V6 M19 14 V6 M5 6.5 L13 2.5 L21 6.5 M7 8 H19 M13 8 V10 M11 10 H15 L14.5 13 H11.5 Z',
    ].join(' '),
    f: 'M6 15 V22 H20 V15 Z',
  },
  // three barrels on a pallet
  oil: {
    d: 'M3 22 H23 M4 20 H22 M6 10 H12 V20 H6 Z M14 10 H20 V20 H14 Z M9 3 H17 V10 H9 Z M6 13 H12 M14 13 H20 M9 6 H17',
    f: 'M6 10 H12 V20 H6 Z M14 10 H20 V20 H14 Z M9 3 H17 V10 H9 Z',
  },
  brazier: {
    d: 'M13 2 Q17.5 6.5 13 10.5 Q8.5 6.5 13 2 M7 11 H19 L16.5 15 H9.5 Z M13 15 V21 M9 22 H17',
    f: 'M7 11 H19 L16.5 15 H9.5 Z',
  },
  // coastal fishing & trade dock: anchor over waves
  dock: {
    d: `${o(13, 6, 2.2)} M13 8.2 V19 M8 11 H18 M6 15 Q8 20 13 20 Q18 20 20 15 M4 22.5 Q8.5 21 13 22.5 Q17.5 24 22 22.5`,
    f: o(13, 6, 2.2),
    c: 'q2',
  },
  mortar: { d: 'M5 20 L13 5 L19 8 L12 20 Z M3 21 H22' },
  totem: { d: 'M12 22 V3 M4 4 L12 9 L20 4 M6 11 L12 15 L18 11' },
  pit: { d: 'M3 14 Q12 7 21 14 Q12 23 3 14 M9 12 V4 H15 V12' },
  priest: { d: 'M13 3 V23 M7 10 H19 M9 23 H17' },
  ranger: { d: 'M8 4 Q19 13 8 22 M8 4 V22 M4 13 H21 M18 10 L21 13 L18 16', f: 'M8 4 Q19 13 8 22 Z' },
  sniper: { d: `${o(13, 13, 6.5)} M13 3 V9 M13 17 V23 M3 13 H9 M17 13 H23` },
  // 守夜人: a hooded archer, bow on the back
  hero: {
    d: `M7 14 Q6 4 13 3 Q20 4 19 14 M4 23 Q5 16 13 16 Q21 16 22 23 M22 2 Q26 12 22 22 ${o(13, 10.5, 3)}`,
    f: 'M7 14 Q6 4 13 3 Q20 4 19 14 L16 13 Q13 15 10 13 Z',
  },
  // 铸铁守卫: a visored helm
  iron: { d: `${HELM} M6 10 H20 M13 10 V23 M9 7 H11 M15 7 H17`, f: HELM },
  // 烈刃剑圣: a horned war-helm with twin crossed katana
  blademaster: {
    d: 'M4 4 L9 10 M22 4 L17 10 M7 10 H19 V16 Q19 21 13 23 Q7 21 7 16 Z M4 22 L22 6 M22 22 L4 6',
    f: 'M7 10 H19 V16 Q19 21 13 23 Q7 21 7 16 Z',
    c: 'ember',
  },
  // 霜誓骑士: spiked frost crown warhelm with icy diamond brow
  lichking: {
    d: 'M5 21 V11 L7 4 L10 9 L13 2 L16 9 L19 4 L21 11 V21 L16 23 V15 H10 V23 Z M9 12 H11 M15 12 H17',
    f: 'M5 21 V11 L7 4 L10 9 L13 2 L16 9 L19 4 L21 11 V21 Z',
    c: 'frost',
  },
  // 食尸鬼: frosted feral undead claw
  'hammer-guard': { d: 'M3 10L10 3L20 13L13 20Z M9 15L3 22 M6 7L16 17' },
  'dwarf-gunner': { d: 'M3 18L12 12L14 13L22 5 M3 18L6 22L14 13 M18 6L22 10' },
  'dwarf-mortar': { d: 'M3 22H23 M6 17L11 9L17 14L13 20 M10 9L14 4L21 10L17 15' },
  wolf: { d: 'M3 3L10 8H16L23 3L20 15L13 23L6 15Z M8 12L11 14 M18 12L15 14' },
  bear: { d: 'M4 9Q0 0 9 5H17Q26 0 22 9Q25 23 13 23Q1 23 4 9 M10 17L13 19L16 17' },
  ogre: { d: 'M4 10Q13 -3 22 10L20 20L13 23L6 20Z M8 17L7 11 M18 17L19 11' },
  'stone-warden': { d: 'M4 10L9 3H17L22 10L19 20L13 23L7 20Z M8 12L13 18L18 12' },
  caldera: { d: 'M2 4L8 8L13 3L18 8L24 4L20 16L13 23L6 16Z M9 13L12 15 M17 13L14 15' },
  'woodland-pikeman': { d: 'M3 23L19 7 M15 7L23 3L19 11Z M10 11L15 16' },
  'net-hunter': { d: 'M3 8Q19 6 18 23 M3 8L18 23 M5 21L22 4 M16 5L22 4L21 10' },
  'ivory-priestess': { d: 'M13 24V12 M13 2L18 7L13 12L8 7Z M4 7Q5 16 13 16Q21 16 22 7' },
  'tomb-oak': { d: 'M7 23L11 16L4 10L3 4 M23 4L22 10L15 16L19 23 M13 17V3 M8 5L13 10L18 5' },
  'tusk-boar': { d: 'M4 8L9 10L17 10L22 8L19 20H7Z M8 19L2 16L2 12 M18 19L24 16L24 12' },
  'web-spider': { d: 'M8 12L4 6L2 3 M18 12L22 6L24 3 M8 16L3 18L2 23 M18 16L23 18L24 23 M13 5Q22 12 13 22Q4 12 13 5' },
  'iron-stag-beetle': { d: 'M6 3L11 8L8 12Q3 20 13 23Q23 20 18 12L15 8L20 3 M13 12V23' },
  'abyss-empress': { d: 'M13 24V8 M6 3V9Q6 13 13 13Q20 13 20 9V3 M13 8L11 4L13 1L15 4Z M8 20Q13 16 18 20' },
  'steel-guard': { d: 'M7 9L9 3H17L19 9V15L16 18H10L7 15Z M3 11V19H7 M23 11V19H19 M10 9H16 M11 18V23 M15 18V23' },
  'sky-falcon': { d: 'M13 21L10 13L2 5Q9 5 13 10Q17 5 24 5L16 13Z M13 10V4' },
  'storm-wolf': { d: 'M4 4L9 8H17L22 4L20 14L13 22L6 14Z M10 13L12 14 M16 13L14 14 M13 17V19' },
  'sky-mender': { d: 'M6 10Q6 3 13 3Q20 3 20 10Z M8 10Q5 16 8 23 M13 10V22 M18 10Q21 16 18 23 M11 6H15' },
  'rift-scorpion': {
    d: 'M7 15H17L19 19L15 22H9L5 19Z M7 15L3 11L6 8 M17 15L21 11L18 8 M12 15Q8 8 13 4Q18 2 20 6L17 7',
  },
  'sky-arbiter': { d: 'M13 24V7 M13 7L10 4L13 1L16 4Z M11 12L2 6Q3 14 11 16 M15 12L24 6Q23 14 15 16' },
  'mountain-titan': { d: 'M9 3H17L19 8L23 10V17L19 15V21H15V17H11V21H7V15L3 17V10L7 8Z M11 7H15' },
  'star-drake': { d: 'M3 17Q9 16 11 11Q12 5 18 4L23 7L18 9Q17 13 20 17Q15 15 13 18Q10 23 3 17 M18 4L16 1' },
  'sky-emperor': { d: 'M6 16L3 5L9 10L13 3L17 10L23 5L20 16Z M6 20H20 M13 10L11 13L13 16L15 13Z' },
  'sky-ascended': { d: 'M13 24V9 M13 9L10 5L13 1L16 5Z M11 13L1 7L7 15L3 19L11 18 M15 13L25 7L19 15L23 19L15 18' },
  ...FIENDS,
  'drowned-guard': { d: 'M5 9L9 3H17L21 9V16L17 23H9L5 16Z M9 12H17 M13 12V19' },
  'tide-priest': { d: 'M13 24V11 M13 11Q6 9 9 4Q13 1 16 5Q17 8 13 8 M6 16Q13 13 20 16' },
  'ray-hunter': { d: 'M4 23L21 5 M15 4L23 3L22 11Z M5 7Q11 9 12 15' },
  'reef-pincer': {
    d: 'M10 13Q1 11 3 3L7 7L10 3Q13 8 10 13 M16 13Q25 11 23 3L19 7L16 3Q13 8 16 13 M8 16Q13 12 18 16V21Q13 24 8 21Z',
  },
  'scarlet-veil': { d: 'M4 13Q4 3 13 3Q22 3 22 13Z M7 13Q5 18 8 23 M13 13Q11 18 13 24 M19 13Q21 18 18 23' },
  'crown-stag': { d: 'M9 13L3 11L2 4 M7 12L7 5 M17 13L23 11L24 4 M19 12L19 5 M9 12H17L16 19L13 24L10 19Z' },
  colossus: { d: 'M4 10L9 3H17L22 10L19 20L13 23L7 20Z M8 12L13 18L18 12' },
  ghoul: {
    d: 'M6 22 Q5 14 9 9 L7 4 M11 10 L13 3 M15 10 L19 4 M17 12 L22 9 M6 22 H18 Q20 17 17 12',
    f: 'M6 22 Q5 14 9 9 H17 Q20 17 18 22 Z',
    c: 'frost',
  },
  // 盾卫: a heater shield with a cross band
  guardsman: {
    d: 'M5 4 H21 V13 Q21 20 13 23 Q5 20 5 13 Z M13 4 V23 M5 11 H21',
    f: 'M5 4 H21 V13 Q21 20 13 23 Q5 20 5 13 Z',
  },
  // 纵火兵: a clay pot with a burning wick
  firebearer: {
    d: `${o(13, 16.5, 6.5)} M11 10.5 V8 H15 V10.5 M13 7 Q9.5 4.5 13 1.5 Q16.5 4.5 13 7`,
    f: 'M13 7 Q9.5 4.5 13 1.5 Q16.5 4.5 13 7 Z',
  },
  zombie: { d: `${ZOMBIE} M11 22 V19.5 M15 22 V19.5 ${o(10, 12.5, 1.6)} ${o(16, 12.5, 1.6)}`, f: ZOMBIE },
  // orders
  move: { d: 'M5 21 L19 7 M11 7 H19 V15' },
  stop: {
    d: 'M10 4 H16 L22 10 V16 L16 22 H10 L4 16 V10 Z M9 13 H17',
    f: 'M10 4 H16 L22 10 V16 L16 22 H10 L4 16 V10 Z',
  },
  hold: { d: `${HOLD} M13 8 V18`, f: HOLD },
  attack: {
    d: 'M21 3 L22.5 4.5 L10.5 16.5 L9 15 Z M6.5 13 L13 19.5 M8 18 L4 22',
    f: 'M21 3 L22.5 4.5 L10.5 16.5 L9 15 Z',
  },
  patrol: { d: 'M5 9 H19 M16 6 L19 9 L16 12 M21 17 H7 M10 14 L7 17 L10 20' },
  // card actions
  learn: { d: 'M13 22 V8 M7 14 L13 8 L19 14 M7 4 H19' },
  build: { d: 'M4 22 L13 13 M10 7.5 L15 3 L23 10 L18.5 14.5 Z', f: 'M10 7.5 L15 3 L23 10 L18.5 14.5 Z' },
  repair: { d: 'M16 4 A5 5 0 0 0 11.5 10.5 L4 18 L8 22 L15.5 14.5 A5 5 0 0 0 22 10 L18.5 11.5 L14.5 7.5 Z' },
  upgrade: { d: 'M6 13 L13 6 L20 13 M6 20 L13 13 L20 20' },
  demolish: { d: 'M5 21 L9 17 M4 9 L17 22 M9 4 L22 17 M12 6.5 L19.5 14' },
  back: { d: 'M16 5 L8 13 L16 21' },
  /** garrison: everyone inside comes out (door + arrow out) */
  unload: { d: 'M4 22 V5 H13 V22 Z M10 13.5 H22 M18.5 10 L22 13.5 L18.5 17', f: 'M4 22 V5 H13 V22 Z' },
  allsol: {
    d:
      `${o(7, 10, 2.5)} ${o(13, 8, 2.5)} ${o(19, 10, 2.5)} M3 21 Q3 15 7 15 Q10 15 10.5 17 ` +
      'M8 21 Q8 13 13 13 Q18 13 18 21 M15.5 17 Q16 15 19 15 Q23 15 23 21',
  },
  callWave: { d: 'M4 11 V15 H8 L19 21 V5 L8 11 Z M8 15 L10 21 H13 L12 17', f: 'M4 11 V15 H8 L19 21 V5 L8 11 Z' },
  /** forge: put a soul stone into a socket */
  socket: { d: `${o(13, 13, 9.5)} M13 7 L18 12 L13 19 L8 12 Z M8 12 H18`, f: 'M13 7 L18 12 L13 19 L8 12 Z' },
  /** forge: reroll an affix */
  reroll: { d: 'M5 11 A8 8 0 0 1 20 8 M20 3 V8 H15 M21 15 A8 8 0 0 1 6 18 M6 23 V18 H11' },
  /** build deputy: a work helm over a crossed hammer and chisel */
  deputy: {
    d: 'M8 3 H18 V9 Q18 12.5 13 13.5 Q8 12.5 8 9 Z M8 7 H18 M5 23 L12 16 M9.5 13.5 L14.5 18.5 M21 23 L13.5 15.5',
    f: 'M8 3 H18 V9 Q18 12.5 13 13.5 Q8 12.5 8 9 Z',
  },
  returnTime: { d: `${o(13, 13, 9)} M13 7 V13 L17 16`, c: 'gold' },
  /** deputy reserve: coins kept under a line */
  keep: { d: `${o(13, 17, 6, 2.5)} M7 17 V20 Q13 25 19 20 V17 M4 9 H22 M13 3 V9 M10 6 L13 9 L16 6`, c: 'gold' },
  // resources (top bar)
  gold: {
    d:
      `${o(13, 13, 8.5)} M13 8.5 V17.5 M10 10.5 H15 Q16.5 10.5 16.5 12 Q16.5 13 15 13 H11 ` +
      'M11 13 Q9.5 13 9.5 14.5 Q9.5 15.5 11 15.5 H16',
    f: o(13, 13, 8.5),
  },
  wood: {
    d: `${o(19, 13, 3, 5)} M19 8 H7 Q4 8 4 13 Q4 18 7 18 H19 M18 12 L19.5 14`,
    f: 'M19 8 H7 Q4 8 4 13 Q4 18 7 18 H19 Z',
  },
  power: { d: 'M15 2 L6 14 H12 L10 24 L20 11 H14 Z', f: 'M15 2 L6 14 H12 L10 24 L20 11 H14 Z' },
  pop: { d: 'M6 15 A7 7 0 0 1 20 15 V17 H6 Z M13 8 V5 M3 21 Q13 17 23 21', f: 'M6 15 A7 7 0 0 1 20 15 V17 H6 Z' },
  kills: { d: 'M5 5 L21 21 M21 5 L5 21 M3.5 9.5 L9.5 3.5 M16.5 3.5 L22.5 9.5' },
  crest: { d: `${HOLD} M9 10 V17 H17 V10 M9 10 H11 V12 H15 V10 H17`, f: HOLD },
} as const satisfies Record<BuildingKey | UnitKey, Glyph> & Record<string, Glyph>;
