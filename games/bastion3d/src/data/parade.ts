// The two armies as the lab parades them, like the neutral courts: the troops in front, what they built behind them,
// row by row. x, z in metres; everybody faces the camera, +z.

import { BLOAT } from './bloat.ts';
import { BREAKER } from './breaker.ts';
import { BDEF, type BuildingKey } from './buildings.ts';
import { FATHER } from './father.ts';
import { HELPERS, type Helper } from './horde-industry.ts';
import { HOST } from './legion.ts';
import { ELITE } from './night.ts';
import { RAM } from './ram.ts';
import { WITCH } from './siege.ts';
import { UDEF, type UnitKey } from './units.ts';
import { SPITTER, ZRANK, ZT, type ZTYPE } from './zombies.ts';

type Kind =
  | { building: BuildingKey; level?: number }
  | { unit: UnitKey }
  | { host: string }
  | { enemy: keyof typeof ZTYPE; rank?: keyof typeof ZRANK }
  | { helper: Helper };
export type Paraded = { name: string; x: number; z: number } & Kind;
/** Camera: x, z and height it looks at, how far off, pitch. */
type Shot = readonly [x: number, z: number, rise: number, r: number, pitch: number];
export interface ParadeRow {
  readonly name: string;
  readonly view: Shot;
  readonly posts: readonly Paraded[];
  /** Buildings are looked at one by one under this shelf's name; troops have their moves. */
  readonly built?: true;
}
export interface Camp {
  readonly view: Shot;
  readonly zones: readonly ParadeRow[];
}

type Entry = { name: string; wide: number } & Kind;
/** `entries` side by side at depth `z`, the middle of the row at x 0. */
function line(z: number, gap: number, entries: readonly Entry[]): Paraded[] {
  let x = -(entries.reduce((sum, e) => sum + e.wide + gap, 0) - gap) / 2;
  return entries.map(({ wide, ...e }) => {
    const at = x + wide / 2;
    x += wide + gap;
    return { ...e, x: at, z } as Paraded;
  });
}
const built = (building: BuildingKey, level?: number, name: string = BDEF[building].name): Entry => ({
  name,
  building,
  level,
  // walls stand five in a row
  wide: BDEF[building].w === 1 ? 5 : BDEF[building].w,
});
const all = (keys: readonly BuildingKey[]): Entry[] => keys.map((k) => built(k));
const men = (keys: readonly UnitKey[], wide: number): Entry[] =>
  keys.map((unit) => ({ name: UDEF[unit].name, unit, wide }));
const hosts = (ids: readonly string[], wide: number): Entry[] =>
  ids.map((host) => ({ name: HOST.find((h) => h.id === host)?.name ?? host, host, wide }));
const dead = (name: string, enemy: keyof typeof ZTYPE, wide: number, rank?: keyof typeof ZRANK): Entry => ({
  name,
  enemy,
  rank,
  wide,
});

const HUMAN_CAMP: Camp = {
  view: [0, -21, 0, 50, 0.36],
  zones: [
    {
      name: '英雄',
      view: [0, -4, 1, 21, 0.24],
      posts: line(-4, 3, men(['hero', 'iron', 'blademaster', 'lichking'], 2)),
    },
    {
      name: '兵种',
      view: [0, -11, 0.8, 38, 0.3],
      posts: line(-11, 1.4, men(['guardsman', 'ranger', 'priest', 'sniper', 'mortar', 'firebearer', 'ghoul'], 3.4)),
    },
    {
      name: '城防',
      built: true,
      view: [0, -24, 1.5, 44, 0.36],
      posts: [
        ...line(-20, 2.6, all(['wall', 'swall', 'gate', 'oil', 'brazier'])),
        ...line(-28, 4, all(['lookout', 'tower', 'frost', 'ballista', 'catapult'])),
      ],
    },
    {
      name: '生产',
      built: true,
      view: [0, -39, 1.5, 48, 0.32],
      posts: [...line(-39, 3, all(['house', 'well', 'altar', 'saw', 'barracks', 'warehouse', 'shop', 'dock']))],
    },
    {
      name: '主城',
      built: true,
      view: [0, -51, 2.5, 38, 0.32],
      posts: line(-51, 7, [built('cc', 1), built('cc', 2, '要塞'), built('cc', 3, '堡垒')]),
    },
  ],
};
const HORDE_CAMP: Camp = {
  view: [0, -28, 0, 72, 0.38],
  zones: [
    {
      name: '首领',
      view: [0, -6, 2.6, 46, 0.24],
      posts: line(-6, 3.4, [
        dead(ZT[3].name, 'boss', 5),
        ...hosts(['F02', 'F04', 'F06', 'F08'], 6),
        dead(FATHER.name, 'fat', 6, 'father'),
      ]),
    },
    {
      name: '精英',
      view: [0, -15, 1.4, 38, 0.26],
      posts: line(-15, 2.2, [
        ...hosts(['E02', 'E04', 'E06'], 3),
        dead(`精英${ZT[0].name}`, 'walker', 2, 'elite'),
        dead(ELITE[ZRANK.champion]?.name ?? '', 'fat', 3, 'champion'),
        dead('营地首领', 'walker', 2.4, 'leader'),
        dead(WITCH.name, 'walker', 2, 'witch'),
        dead(BREAKER.name, 'fat', 2.6, 'breaker'),
        dead(RAM.name, 'fat', 3, 'ram'),
      ]),
    },
    {
      name: '兵种',
      view: [0, -25, 1, 50, 0.3],
      posts: [
        ...line(-23, 2.4, hosts(['U01', 'U02', 'U03', 'U04', 'U05', 'U06', 'S02', 'S04', 'S06'], 3)),
        ...line(-28, 3, [
          dead(ZT[0].name, 'walker', 3.4),
          dead(ZT[1].name, 'runner', 3.4),
          dead(ZT[2].name, 'fat', 4.4),
          dead(BLOAT.name, 'fat', 4.4, 'bloat'),
          dead(SPITTER.name, 'walker', 3.4, 'spitter'),
        ]),
      ],
    },
    {
      name: '后勤',
      view: [0, -34, 0.9, 20, 0.26],
      posts: line(
        -34,
        2.6,
        (Object.keys(HELPERS) as Helper[]).map((helper) => ({ name: HELPERS[helper].name, helper, wide: 2 })),
      ),
    },
    {
      name: '城防',
      built: true,
      view: [0, -41, 1.4, 46, 0.4],
      posts: line(-41, 2.8, all(['D01', 'D02', 'D03', 'D04', 'D05', 'spike', 'totem', 'pit', 'pool'])),
    },
    {
      name: '兵工',
      built: true,
      view: [0, -50, 1.8, 66, 0.4],
      posts: line(-50, 2.4, all(['S01', 'S03', 'S05', 'B01', 'B02', 'B03', 'B04', 'B05', 'B06', 'E01', 'E03', 'E05'])),
    },
    {
      name: '资源与研究',
      built: true,
      view: [0, -59, 1.8, 62, 0.4],
      posts: line(-59, 2.4, all(['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'T01', 'T02', 'T03', 'T04', 'T05'])),
    },
    {
      name: '神殿与巢穴',
      built: true,
      view: [0, -71, 3.5, 74, 0.34],
      posts: line(-71, 3.4, all(['F01', 'F03', 'hive', 'nest', 'F05', 'F07'])),
    },
  ],
};
export const CAMPS_ON_PARADE = { human: HUMAN_CAMP, legion: HORDE_CAMP } as const;
