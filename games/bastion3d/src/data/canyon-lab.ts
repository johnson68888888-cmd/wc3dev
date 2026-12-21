// Iron Canyon preview poses are Y-up, animated facing +Z, static facing +X. Scale is in metres per source unit.
import { CALDERA, FURNACE, MAGMA_ELITE, MOUNTAIN_LORD } from './caldera.ts';

type View = readonly [distance: number, height: number, yaw: number, pitch: number];
type Subject = {
  name: string;
  model: string;
  x: number;
  z: number;
  scale: number;
  frame: View;
  yaw?: number;
  lift?: number;
};
type Action = {
  stride: number;
  strikeView?: View;
  spellView?: View;
  opening?: 'Walk' | 'Idle';
  contact: readonly [x: number, height: number, reach: number];
  dust: readonly (readonly [phase: number, x: number, z: number])[];
  shot?: 'rifle' | 'mortar' | 'bolt' | 'grace';
  pacific?: boolean;
};
export type CanyonModel = Subject & ({ actor: Action } | { landmark: true } | { scenery: true; equipment?: true });

const cast: readonly CanyonModel[] = [
  {
    name: '焚山之主',
    model: CALDERA,
    x: -41.5,
    z: 47,
    scale: MOUNTAIN_LORD.sc,
    frame: [20.2, 3.64, -0.36, 0.31],
    actor: {
      opening: 'Idle',
      spellView: [28.6, 2.46, -0.57, 0.53],
      strikeView: [20, 3.65, -0.61, 0.28],
      stride: FURNACE.stride,
      contact: [0.015, 0.556, 0.763],
      dust: [[0.46, 0.171, 0.242]],
    },
  },
  {
    name: '野狼',
    model: 'wolf',
    x: -21,
    z: 46,
    scale: 1.68,
    frame: [3.84, 0.65, -1.04, 0.22],
    actor: {
      stride: 0.679,
      contact: [0, 0.53, 0.945],
      dust: [
        [0.378, -0.087, -0.282],
        [0.4, 0.111, -0.24],
        [0.591, -0.095, 0.735],
        [0.622, 0.127, 0.69],
      ],
    },
  },
  {
    name: '巨熊',
    model: 'bear',
    x: -15,
    z: 46,
    scale: 2.86,
    frame: [5.98, 1.18, -0.82, 0.23],
    actor: {
      stride: 0.515,
      opening: 'Walk',
      strikeView: [8.03, 1.58, -0.82, 0.21],
      contact: [0.275, 0.247, 0.587],
      dust: [
        [0.615, -0.2, 0.43],
        [0.631, 0.21, 0.43],
      ],
    },
  },
  {
    name: '熔岩巨像',
    model: 'magma-colossus',
    x: -35,
    z: 46,
    scale: MAGMA_ELITE.sc,
    frame: [9.6, 2.06, -0.49, 0.19],
    actor: { stride: FURNACE.eliteStride, contact: [-0.02, 0.58, 0.76], dust: [[0.46, 0.171, 0.242]] },
  },
  {
    name: '岩石怪',
    model: 'stone-warden',
    x: -28,
    z: 46,
    scale: 3.1,
    frame: [6.95, 1.47, -0.5, 0.22],
    actor: { stride: 0.64, contact: [-0.04, 0.57, 0.86], dust: [[0.46, 0.207, 0.242]] },
  },
  {
    name: '铁锤卫士',
    model: 'hammer-guard',
    x: -9,
    z: 46,
    scale: 1.76,
    frame: [4.37, 0.95, -0.78, 0.18],
    actor: { stride: 0.793, contact: [-0.02, 0.54, 0.75], dust: [[0.46, 0.151, 0.242]] },
  },
  {
    name: '食人魔',
    model: 'ogre',
    x: -3,
    z: 46,
    scale: 2.92,
    frame: [7.73, 1.68, -0.79, 0.2],
    actor: { stride: 0.79, contact: [-0.06, 0.57, 0.92], dust: [[0.46, 0.173, 0.242]] },
  },
  {
    name: '矮人火枪手',
    model: 'dwarf-gunner',
    x: 3,
    z: 46,
    scale: 1.74,
    frame: [4.19, 0.94, -0.81, 0.18],
    actor: { stride: 0.742, contact: [0, 0.79, 4], dust: [], shot: 'rifle' },
  },
  {
    name: '矮人迫击炮手',
    model: 'dwarf-mortar',
    x: 9,
    z: 46,
    scale: 1.84,
    frame: [4.53, 0.97, -0.95, 0.22],
    actor: { stride: 0.654, contact: [0, 0.61, 5.7], dust: [], shot: 'mortar' },
  },
];

const landmarks: readonly CanyonModel[] = [
  {
    name: '矮人雇佣兵营',
    model: 'mercenary-hall',
    landmark: true,
    x: -11,
    z: 31,
    scale: 6,
    frame: [11.8, 2.4, 0.32, 0.42],
  },
  { name: '废弃铁矿', model: 'iron-mine', landmark: true, x: -31, z: 31, scale: 5.45, frame: [11.6, 2.19, 0.42, 0.42] },
  { name: '宝石矿', model: 'gem-mine', landmark: true, x: -22, z: 31, scale: 5.3, frame: [11.4, 2.15, -0.33, 0.38] },
  { name: '废弃堡垒', model: 'lost-fort', landmark: true, x: -1, z: 30, scale: 7.2, frame: [14.7, 2.95, 0.39, 0.4] },
  { name: '传送门', model: 'gate', landmark: true, x: 8, z: 31, scale: 4.68, frame: [10.73, 2.43, -0.25, 0.24] },
];

const scenery: readonly CanyonModel[] = [
  {
    name: '矿车',
    model: 'cart',
    scenery: true,
    x: -31,
    z: 36.32,
    lift: 0.129,
    scale: 1.25,
    frame: [3.5, 0.72, 0.61, 0.39],
  },
  { name: '轨道', model: 'rails', scenery: true, x: -31, z: 36.65, scale: 2.14, frame: [6.95, 0.48, -0.74, 0.85] },
  { name: '矿石堆', model: 'ore', scenery: true, x: -28.3, z: 34.9, scale: 1.94, frame: [3.74, 0.52, 0.6, 0.49] },
  {
    name: '断桥',
    model: 'bridge',
    scenery: true,
    x: -39.5,
    z: 37.2,
    yaw: -0.48,
    scale: 6.2,
    frame: [12.3, 2.03, 0.34, 0.42],
  },
  { name: '悬崖', model: 'cliff', scenery: true, x: -39.5, z: 30, scale: 7.7, frame: [13.6, 1.69, -0.33, 0.67] },
  { name: '废弃马车', model: 'wagon', scenery: true, x: -5.75, z: 36.3, scale: 3.47, frame: [6.75, 1.2, -0.61, 0.36] },
  { name: '营地装饰', model: 'supplies', scenery: true, x: -15.65, z: 34, scale: 2.43, frame: [5.1, 1.07, 0.26, 0.27] },
];
export const CANYON_MODELS: readonly CanyonModel[] = [...cast, ...landmarks, ...scenery];
export const CANYON_VIEW = {
  name: '铁血峡谷',
  overview: 'canyon',
  x: -16.9,
  z: 41.8,
  frame: [55, 1, 0, 0.61],
} as const;
export const STRIKE_PHASE = FURNACE.contact;
