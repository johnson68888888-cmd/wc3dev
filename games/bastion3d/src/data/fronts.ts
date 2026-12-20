// Fixed deployment geometry in percentages from the north-west. Side numbers follow DIRS4.
import { MAP_SIZES, type MapSize, type MapSpec } from './map.ts';
export type MapPoint = readonly [number, number];
export interface Front {
  pass?: 'east' | 'north';
  tag: string;
  desc: string;
  size: MapSize;
  bases: readonly (readonly [number, number, string])[];
  hive: MapPoint;
  lanes: readonly { side: number; via: readonly MapPoint[] }[];
}
const lane = (side: number, ...via: MapPoint[]) => ({ side, via });
export const FRONTS: Readonly<Record<number, Front>> = {
  4219: {
    pass: 'east',
    tag: '东西单口',
    desc: '东侧两路尸潮汇入唯一的谷口。玩家在西侧选址。',
    size: 'large',
    bases: [
      [16, 50, '西谷'],
      [24, 22, '北坡'],
      [24, 78, '南坡'],
    ],
    hive: [86, 50],
    lanes: [lane(0, [87, 23], [69, 44], [59, 50], [40, 50]), lane(0, [87, 77], [69, 56], [59, 50], [40, 50])],
  },
  10452: {
    tag: '三面山口',
    desc: '东西山道与北侧雪原各有一个刷怪口，主巢在东北。',
    size: 'vast',
    bases: [
      [45, 54, '谷心'],
      [49, 78, '南原'],
      [15, 69, '西岭'],
    ],
    hive: [86, 16],
    lanes: [lane(1, [8, 42], [21, 50], [34, 50]), lane(3, [50, 9], [50, 30]), lane(0, [91, 64], [80, 50], [65, 50])],
  },
  6188: {
    pass: 'north',
    tag: '南北单口',
    desc: '北方来敌从雪崖中间穿过。南侧有三个固定出生点。',
    size: 'huge',
    bases: [
      [48, 87, '南谷'],
      [15, 72, '西坡'],
      [85, 72, '东坡'],
    ],
    hive: [50, 12],
    lanes: [lane(3, [23, 16], [40, 31], [50, 42], [50, 61]), lane(3, [77, 16], [60, 31], [50, 42], [50, 61])],
  },
  2026: {
    tag: '四角高地',
    desc: '四个出生点分布在环谷高地。主巢在北，刷怪口在谷地两端和南侧。',
    size: 'large',
    bases: [
      [24, 25, '西北'],
      [76, 25, '东北'],
      [24, 75, '西南'],
      [76, 75, '东南'],
    ],
    hive: [50, 12],
    lanes: [lane(1, [8, 50], [30, 50]), lane(0, [92, 50], [70, 50]), lane(2, [50, 90], [50, 70])],
  },
  3108: {
    tag: '四面来袭',
    desc: '四个刷怪口对准中央高地的四条坡道，主巢在东北角。',
    size: 'large',
    bases: [
      [50, 50, '中央'],
      [37, 39, '西台'],
      [63, 61, '东台'],
    ],
    hive: [83, 14],
    lanes: [
      lane(3, [50, 8], [50, 32]),
      lane(0, [92, 50], [68, 50]),
      lane(2, [50, 90], [50, 68]),
      lane(1, [8, 50], [32, 50]),
    ],
  },
  5502: {
    tag: '背海布防',
    desc: '东侧临海，尸潮只从西北和西南两处陆地入口进场。',
    size: 'large',
    bases: [
      [64, 28, '北港'],
      [55, 50, '港湾'],
      [67, 74, '南港'],
    ],
    hive: [13, 49],
    lanes: [lane(1, [15, 18], [35, 31]), lane(1, [15, 82], [35, 69])],
  },
  7304: {
    tag: '林间三路',
    desc: '东侧主巢，北、东、南三条林道都有固定刷怪口。',
    size: 'giant',
    bases: [
      [20, 24, '北林'],
      [29, 50, '林间'],
      [20, 76, '南林'],
    ],
    hive: [87, 28],
    lanes: [lane(3, [51, 9], [50, 25]), lane(0, [91, 50], [66, 50], [35, 50]), lane(2, [51, 90], [50, 75])],
  },
  8041: {
    tag: '南北双线',
    desc: '西侧两路来敌绕过山体，分别沿北岸与南岸靠近东侧城址。',
    size: 'huge',
    bases: [
      [69, 49, '海湾'],
      [65, 27, '北岸'],
      [65, 73, '南岸'],
    ],
    hive: [9, 50],
    lanes: [lane(1, [12, 24], [44, 24], [61, 30]), lane(1, [12, 76], [44, 76], [61, 70])],
  },
  9127: {
    tag: '近距双口',
    desc: '东北角是主巢，尸潮从北面和东面逼近。西南一带可选址。',
    size: 'medium',
    bases: [
      [23, 72, '西南'],
      [23, 44, '西坡'],
      [54, 76, '南麓'],
    ],
    hive: [82, 15],
    lanes: [lane(3, [44, 12], [36, 29]), lane(0, [89, 55], [70, 62])],
  },
  11808: {
    tag: '四向夹击',
    desc: '湖畔四路来敌，东北主巢。推荐 512 米，探索全部中立地标、野怪和世界首领。',
    size: 'vast',
    bases: [
      [50, 55, '原心'],
      [30, 33, '西北'],
      [32, 73, '西南'],
      [68, 75, '东南'],
    ],
    hive: [83, 14],
    lanes: [
      lane(1, [10, 33], [22, 38]),
      lane(3, [55, 10], [55, 28]),
      lane(0, [92, 31], [72, 36]),
      lane(2, [84, 88], [70, 84]),
    ],
  },
};
export const FRONT_RULE = {
  pass: 8,
  road: 5,
  shoulder: 5,
  throat: 14,
  flare: 40,
  nestBuffer: 14,
  base: 11,
  gate: 7,
  spawn: 4,
  hive: 10,
  ally: 8,
  spacing: 32,
};
export function battleFront(m: MapSpec): Front | undefined {
  if (m.start === undefined) return;
  const front = FRONTS[m.seed];
  return front?.bases[m.start] ? front : undefined;
}
export function frontPoint(m: MapSpec, [x, z]: MapPoint): MapPoint {
  const n = MAP_SIZES[m.size];
  return [Math.round(n * (x / 100 - 0.5)), Math.round(n * (z / 100 - 0.5))];
}
export function frontBase(m: MapSpec, f: Front): MapPoint {
  const [x, z] = f.bases[m.start ?? 0];
  return frontPoint(m, [x, z]);
}

// Keep the allied courtyard in the same basin, away from the entry and hive clearings.
export function frontAlly(m: MapSpec, f: Front): MapPoint {
  const [x, z] = frontBase(m, f);
  const n = MAP_SIZES[m.size];
  const d = FRONT_RULE.spacing;
  const anchors = [f.hive, ...f.lanes.map((l) => l.via[0]), ...f.bases.map(([a, b]): MapPoint => [a, b])].map((p) =>
    frontPoint(m, p),
  );
  let score = Number.NEGATIVE_INFINITY;
  let best: MapPoint = [x, z];
  for (let i = 0; i < 16; i++) {
    const u = x + Math.round(Math.cos((i * Math.PI) / 8) * d);
    const v = z + Math.round(Math.sin((i * Math.PI) / 8) * d);
    const margin = n / 2 - Math.max(Math.abs(u), Math.abs(v));
    if (
      margin < 12 ||
      (f.pass === 'east' && u > -15) ||
      (f.pass === 'north' && v < 15) ||
      (m.water === 'sea' && u > n * 0.29)
    )
      continue;
    const gap = Math.min(...anchors.map(([a, b]) => Math.hypot(a - u, b - v)));
    const value = gap + Math.min(margin, 20) * 0.2 - Math.abs(u - x) * 0.01;
    if (value > score) {
      score = value;
      best = [u, v];
    }
  }
  return best;
}
export function frontRoutes(m: MapSpec, f: Front): MapPoint[][] {
  const base = frontBase(m, f);
  return f.lanes.map((l) => [...l.via.map((p) => frontPoint(m, p)), base]);
}
