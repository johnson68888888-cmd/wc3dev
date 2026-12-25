// Selection portrait framing in native rig units, relative to the idle head joint.

import type { CROWD_LOOKS } from './crowd-variants.ts';
import { ARCANE_PORTRAITS } from './portraits-arcane.ts';
import { HORDE_PORTRAITS, type HordePortrait } from './portraits-horde.ts';
import type { SkyKey } from './sky-wild.ts';
import type { UnitKey } from './units.ts';

export const STUDIO = {
  pixels: 288,
  background: 0x16151a,
  sky: 0xfff1df,
  ground: 0x948399,
  fill: 1.3,
  key: 0xffe4c4,
  keyPos: [-2, 3, 4],
  rimPos: [2, 2, -2],
  edge: 3.6,
  fov: 25,
  near: 0.02,
  far: 40,
  speed: 0.85,
} as const;

// Field height, down from head, camera yaw and elevation in radians, key light strength and rim tint.
type Frame = readonly [span: number, drop: number, yaw: number, pitch: number, key: number, rim: number];
export const PORTRAITS = {
  ...HORDE_PORTRAITS,
  hero: [0.7, 0.006, -0.24, 0.035, 3.3, 0xffb967],
  iron: [0.93, -0.004, 0.24, 0.025, 3.2, 0x8ecaff],
  blademaster: [0.64, 0.002, -0.41, 0.022, 3.1, 0x65d5ff],
  lichking: [1.025, -0.016, 0.32, 0.015, 3.5, 0x50caff],
  caldera: [0.39, 0.05, -0.24, 0.04, 3.9, 0xff6f28],
  'hammer-guard': [0.42, 0.04, 0.26, 0.06, 3.7, 0xffb76b],
  'dwarf-gunner': [0.45, 0.02, -0.24, 0.05, 3.8, 0xffda82],
  'dwarf-mortar': [0.43, 0.04, 0.24, 0.04, 3.8, 0xffbf71],
  wolf: [0.52, 0, -0.5, 0.07, 3.9, 0xbce4ff],
  bear: [0.49, 0, -0.52, 0.1, 3.9, 0xffc67f],
  ogre: [0.43, 0.05, -0.24, 0.04, 3.8, 0xff9a65],
  'stone-warden': [0.45, 0.05, 0.3, 0.07, 4, 0xb7e9ff],
  'woodland-pikeman': [0.39, 0.015, 0.25, 0.05, 3.7, 0xffcf81],
  'net-hunter': [0.42, 0.01, -0.23, 0.05, 3.8, 0xd9d2a2],
  'ivory-priestess': [0.4, 0.012, 0.24, 0.045, 3.8, 0xffba5a],
  'tomb-oak': [0.48, 0.01, 0.24, 0.04, 3.8, 0x62dabc],
  'tusk-boar': [0.55, 0, -0.56, 0.1, 3.9, 0xffba64],
  'web-spider': [0.84, 0, -0.25, 0.48, 3.8, 0xda75e4],
  'iron-stag-beetle': [0.62, 0, -0.5, 0.48, 3.9, 0xd3e48a],
  'crown-stag': [0.62, 0.02, -0.5, 0.05, 3.9, 0xd8404a],
  'steel-guard': [1.25, 0, -0.3, 0.05, 3.9, 0x7fc4ff],
  'sky-falcon': [1.9, 0, -0.5, 0.08, 3.9, 0x7fc4ff],
  'storm-wolf': [1.5, 0, -0.55, 0.08, 3.9, 0x7fc4ff],
  'sky-mender': [2.6, 0.35, -0.3, 0.05, 3.9, 0x7fc4ff],
  'rift-scorpion': [5.4, -0.3, -0.5, 0.3, 3.9, 0x7fc4ff],
  'sky-arbiter': [1.35, 0, 0.3, 0.04, 3.9, 0x7fc4ff],
  'mountain-titan': [2.7, 0.1, -0.28, 0.05, 3.9, 0x7fc4ff],
  'star-drake': [3, 0, -0.55, 0.08, 3.9, 0x7fc4ff],
  'sky-emperor': [3.6, 0.2, -0.45, 0.02, 3.9, 0x7fc4ff],
  'sky-ascended': [4, 0.2, 0.4, 0.02, 3.9, 0x7fc4ff],
  ...ARCANE_PORTRAITS,
  'drowned-guard': [0.95, 0, -0.28, 0.05, 3.9, 0x6fe0d0],
  'tide-priest': [0.8, 0, 0.28, 0.05, 3.9, 0x6fe0d0],
  'ray-hunter': [0.8, 0, -0.3, 0.05, 3.9, 0x6fe0d0],
  'reef-pincer': [1.8, 0, -0.5, 0.3, 3.9, 0xff6a50],
  'scarlet-veil': [2.4, 0.4, -0.3, 0.08, 3.9, 0xff6a50],
  'abyss-empress': [1.8, 0, 0.26, 0.03, 3.9, 0xff6a50],
  colossus: [0.43, 0.05, 0.26, 0.06, 4, 0xff933a],
  ghoul: [0.625, 0.018, -0.21, -0.1, 3.7, 0x85eebe],
  mortar: [0.7, 0.015, 0.34, 0.07, 3.5, 0xffac56],
  witch: [0.65, 0.01, 0.33, 0.04, 3.7, 0xab8bcc],
  priest: [0.59, 0.015, -0.24, 0.18, 4, 0xffdf97],
  ranger: [0.59, 0.015, -0.24, 0.18, 4, 0x79c5ff],
  sniper: [0.81, -0.02, 0.36, -0.18, 4.2, 0xff9961],
  guardsman: [0.89, -0.01, 0.18, -0.15, 3.5, 0x88d2ff],
  firebearer: [0.66, 0.01, -0.35, -0.02, 3.4, 0xff9948],
  spitter: [0.69, 0.015, -0.32, -0.08, 3.7, 0xf69244],
  breaker: [0.88, 0.035, -0.33, -0.1, 3.5, 0xe65031],
  walker: [0.65, 0.015, -0.46, -0.09, 3.8, 0xb7df9b],
  coat: [0.8, 0.012, -0.3, -0.1, 3.8, 0x8fbdb0],
  runner: [0.63, 0.036, 0.35, -0.15, 4, 0xff6547],
  fat: [0.83, 0.035, -0.22, -0.08, 3.7, 0xe69446],
  bloat: [0.82, 0.014, 0.36, -0.08, 3.4, 0x8cdf52],
  ram: [0.68, 0.07, -0.3, -0.06, 3.4, 0xea8a62],
  elite: [0.69, 0.025, 0.24, 0.02, 3.6, 0xff6174],
  champion: [1.06, 0.02, -0.3, -0.04, 3.6, 0xffaa57],
  leader: [1.05, 0.012, 0.3, -0.02, 3.6, 0xc27ffd],
  father: [1.02, 0.016, -0.31, 0.015, 3.3, 0xb48afe],
  king: [0.8, 0.095, -0.12, -0.54, 3.8, 0xff7145],
} as const satisfies Record<
  | import('./frontier.ts').Wildlife
  | 'crown-stag'
  | HordePortrait
  | SkyKey
  | Exclude<UnitKey, SkyKey>
  | (typeof CROWD_LOOKS)[number][number]
  | 'father'
  | 'king',
  Frame
>;

export type PortraitKey = keyof typeof PORTRAITS;
export const hasPortrait = (key: string): key is PortraitKey => Object.hasOwn(PORTRAITS, key);
/** The joint framed on a body without a head. */
export const HEADLESS: Partial<Record<PortraitKey, string>> = {
  'web-spider': 'tripoSpine_1',
  'rift-scorpion': 'Hull',
  'sky-mender': 'Dome',
  'reef-pincer': 'Hull',
  'scarlet-veil': 'Crown',
  S06: 'RHead',
  U04: 'RJaw',
  E04: 'RHead',
  F04: 'Head_2',
  F06: 'Skull0',
};
