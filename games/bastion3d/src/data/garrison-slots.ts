// 3D garrison perch mounts per building key (building-local metres + idle watch yaw), shared by garrison.ts
// (projectile muzzle origin) and garrison-view.ts (rendering visible soldiers integrated on the building).
import { CITY_SCALE } from './building-study.ts';
import type { BuildingKey } from './buildings.ts';
import { towerLift } from './shots.ts';
import { GARRISON } from './units.ts';

export interface GarrisonPerch {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Outward sentry yaw (radians) when no zombie is in range. */
  readonly yaw: number;
}

/** The city mesh is scaled down to its current footprint. Keep visible sentries and their muzzles together. */
export function perchScale(key: BuildingKey): number {
  return GARRISON.perchScale * (key === 'cc' ? CITY_SCALE : 1);
}

const DEFAULT_PERCH: GarrisonPerch = { x: 0, y: 4.0, z: 0, yaw: 0 };
const GARRISON_PERCHES: Partial<Record<BuildingKey, readonly GarrisonPerch[]>> = {
  cc: [
    { x: -2, y: 4.16, z: -1.9, yaw: -1.8 },
    { x: 2, y: 4.15, z: -1.9, yaw: 1.8 },
    { x: -2, y: 4.16, z: 1.635, yaw: -0.3 },
    { x: 2, y: 4.17, z: 1.635, yaw: 0.3 },
  ].map(({ x, y, z, yaw }) => ({ x: x * CITY_SCALE, y: y * CITY_SCALE, z: z * CITY_SCALE, yaw })),
  tower: [
    { x: -0.44, y: 3.49, z: 0.32, yaw: -0.5 },
    { x: 0.44, y: 3.49, z: 0.32, yaw: 0.5 },
    { x: 0, y: 3.49, z: -0.47, yaw: 2.92 },
  ],
  lookout: [
    { x: -0.37, y: 3.4, z: 0.255, yaw: -0.45 },
    { x: 0.32, y: 3.4, z: -0.379, yaw: 1.1 },
    { x: 0.33, y: 3.4, z: 0.31, yaw: 0.32 },
  ],
};

// Upgrades open two gatehouse posts and then the rear walk. Keep the corner guards in place.
const decks = [
  ...(GARRISON_PERCHES.cc ?? []),
  ...[-1, 1].map((sign) => ({ x: sign * 0.5, y: 2.36, z: 1.55, yaw: sign * 0.25 })),
  ...[-1, 1].map((sign) => ({ x: sign * 0.53, y: 2.36, z: -1.74, yaw: sign * 2.9 })),
];
const towerDecks = [1, 2, 3].map((level) =>
  (GARRISON_PERCHES.tower ?? []).map((p) => ({ ...p, y: p.y + towerLift(level) })),
);
/** Soldier perch `slot` on building `key` (falls back cleanly if a custom building adds more slots). */
export function garrisonPerch(key: BuildingKey, slot: number, level = 1): GarrisonPerch {
  if (key === 'cc' && level > 1) return decks[slot] ?? DEFAULT_PERCH;
  const list = key === 'tower' ? (towerDecks[level - 1] ?? towerDecks[0]) : GARRISON_PERCHES[key];
  return list?.[slot] ?? list?.[0] ?? DEFAULT_PERCH;
}
