// 3D garrison perch mounts per building key (building-local metres + idle watch yaw), shared by garrison.ts
// (projectile muzzle origin) and garrison-view.ts (rendering visible soldiers integrated on the building).
import { BUILDING_STUDY } from './building-study.ts';
import type { BuildingKey } from './buildings.ts';

export interface GarrisonPerch {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  /** Outward sentry yaw (radians) when no zombie is in range. */
  readonly yaw: number;
}

const DEFAULT_PERCH: GarrisonPerch = { x: 0, y: 4.0, z: 0, yaw: 0 };
const studyPerches: Partial<Record<BuildingKey, readonly GarrisonPerch[]>> = {
  cc: [
    { x: -2, y: 4.16, z: -1.9, yaw: -1.8 },
    { x: 2, y: 4.15, z: -1.9, yaw: 1.8 },
    { x: -2, y: 4.16, z: 1.635, yaw: -0.3 },
    { x: 2, y: 4.17, z: 1.635, yaw: 0.3 },
  ],
  tower: [
    { x: -0.39, y: 3.49, z: 0.34, yaw: -0.5 },
    { x: 0.37, y: 3.49, z: -0.32, yaw: 1.05 },
  ],
  lookout: [
    { x: -0.37, y: 3.4, z: 0.255, yaw: -0.45 },
    { x: 0.32, y: 3.4, z: -0.379, yaw: 1.1 },
  ],
};

/** Perches match cc-model.ts (keep belfry + front/east fortified hoardings) and tower-model.ts (tower & lookout). */
const GARRISON_PERCHES: Partial<Record<BuildingKey, readonly GarrisonPerch[]>> = {
  cc: [
    // slot 0: stone keep tower belfry overwatch
    { x: -1.55, y: 6.18, z: -1.45, yaw: 0.45 },
    // slot 1 & 2: front fortified timber hoarding balcony above the steps & braziers
    { x: -0.9, y: 2.49, z: 2.12, yaw: -0.3 },
    { x: 0.9, y: 2.49, z: 2.12, yaw: 0.3 },
    // slot 3: east-flank fortified sentry balcony facing the camera's right side
    { x: 2.4, y: 2.49, z: 0.1, yaw: 1.3 },
  ],
  tower: [
    { x: -0.4, y: 4.68, z: 0.34, yaw: -0.5 },
    { x: 0.38, y: 4.68, z: -0.32, yaw: 1.05 },
  ],
  lookout: [
    { x: -0.28, y: 6.52, z: 0.24, yaw: -0.45 },
    { x: 0.28, y: 6.52, z: -0.24, yaw: 1.1 },
  ],
};

/** Soldier perch `slot` on building `key` (falls back cleanly if a custom building adds more slots). */
export function garrisonPerch(key: BuildingKey, slot: number): GarrisonPerch {
  const list = BUILDING_STUDY ? studyPerches[key] : GARRISON_PERCHES[key];
  return list?.[slot] ?? list?.[0] ?? DEFAULT_PERCH;
}
