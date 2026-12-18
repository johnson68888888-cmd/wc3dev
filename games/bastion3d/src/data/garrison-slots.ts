// 3D garrison perch mounts per building key (building-local metres + idle watch yaw), shared by garrison.ts
// (projectile muzzle origin) and garrison-view.ts (rendering visible soldiers integrated on the building).
import { CITY_SCALE, CITY_WIDTH, UPPER_KEEP } from './building-study.ts';
import type { BuildingKey } from './buildings.ts';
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
    { x: -0.39, y: 3.49, z: 0.34, yaw: -0.5 },
    { x: 0.37, y: 3.49, z: -0.32, yaw: 1.05 },
  ],
  lookout: [
    { x: -0.37, y: 3.4, z: 0.255, yaw: -0.45 },
    { x: 0.32, y: 3.4, z: -0.379, yaw: 1.1 },
  ],
};

// The inner keep faces the rear. Its four watch posts follow the same half-turn and uniform scale.
const decks = (['cc2', 'cc3'] as const).map((key) => {
  const { width, base, z } = UPPER_KEEP[key];
  const scale = width / CITY_WIDTH;
  const inner = (GARRISON_PERCHES.cc ?? []).map((p) => ({
    x: -p.x * scale,
    y: base + p.y * scale,
    z: z - p.z * scale,
    yaw: p.yaw + Math.PI,
  }));
  const front = [-1, 1].map((sign) => ({
    x: sign * (key === 'cc2' ? 0.5 : 0.41),
    y: key === 'cc2' ? 1.78 : 1.91,
    z: key === 'cc2' ? 1.5 : 1.46,
    yaw: sign * 0.2,
  }));
  const sides = [-1, 1].map((sign) => ({ x: sign * 1.7, y: 1.55, z: 0, yaw: (sign * Math.PI) / 2 }));
  return [...inner, ...front, ...sides];
});
/** Soldier perch `slot` on building `key` (falls back cleanly if a custom building adds more slots). */
export function garrisonPerch(key: BuildingKey, slot: number, level = 1): GarrisonPerch {
  if (key === 'cc' && level > 1) return decks[level - 2]?.[slot] ?? DEFAULT_PERCH;
  const list = GARRISON_PERCHES[key];
  return list?.[slot] ?? list?.[0] ?? DEFAULT_PERCH;
}
