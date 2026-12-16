// 3D garrison perch mounts per building key (building-local metres + idle watch yaw), shared by garrison.ts
// (projectile muzzle origin) and garrison-view.ts (rendering visible soldiers integrated on the building).
import { CITY_SCALE } from './building-study.ts';
import type { BuildingKey } from './buildings.ts';

export interface GarrisonPerch {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Outward sentry yaw (radians) when no zombie is in range. */
  readonly yaw: number;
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
    { x: -0.39, y: 3.49, z: 0.34, yaw: -0.5 },
    { x: 0.37, y: 3.49, z: -0.32, yaw: 1.05 },
  ],
  lookout: [
    { x: -0.37, y: 3.4, z: 0.255, yaw: -0.45 },
    { x: 0.32, y: 3.4, z: -0.379, yaw: 1.1 },
  ],
};

/** Soldier perch `slot` on building `key` (falls back cleanly if a custom building adds more slots). */
export function garrisonPerch(key: BuildingKey, slot: number): GarrisonPerch {
  const list = GARRISON_PERCHES[key];
  return list?.[slot] ?? list?.[0] ?? DEFAULT_PERCH;
}
