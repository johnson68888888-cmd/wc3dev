// The patrol radius is a destination, never a grant of sight.
import type { BuildingKey } from './buildings.ts';
export const RECON = {
  distance: 84,
  returnMargin: 7,
  reserve: 4,
  minTime: 18,
  short: 64,
  near: 8,
  critical: 80,
  half: 50,
  limit: 48,
  refresh: 15,
} as const;
export interface Sighting {
  id: number;
  key: BuildingKey;
  time: number;
  x: number;
  z: number;
  stage: number;
  serial: number;
  pct: number;
}
