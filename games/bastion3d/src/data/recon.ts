// The patrol radius is a destination, never a grant of sight.
import type { BuildingKey } from './buildings.ts';
export const RECON = {
  distance: 84,
  returnMargin: 7,
  reserve: 4,
  scoutStart: 12,
  radius: 92,
  shortRange: 64,
  deep: 148,
  expedition: 168,
  huntTeam: 9,
  huntMin: 4,
  huntSearch: 6,
  huntGuard: 3,
  huntWindow: 112,
  huntInterval: 220,
  huntRecall: 110,
  avoid: 11,
  sidestep: 9,
  huntRadius: 135,
  huntSafe: 18,
  huntMargin: 14,
  deepLimit: 3,
  turns: [
    [-0.72, 1],
    [1, -0.72],
    [0.8, 1],
    [-0.34, 0.85],
    [0.85, -0.34],
    [1, 0.4],
  ],
  expeditionSpeed: 2.6,
  exploreAfter: 4,
  deepShare: 0.8,
  ringStep: 0.75,
  sweep: 21,
  searchStep: 5,
  scoutShare: 4,
  team: 5,
  regroup: 8,
  leadLifetime: 210,
  flank: 10,
  fan: 0.32,
  lanes: 3,
  timeout: 52,
  retreat: 0.46,
  scoutWindow: 32,
  raidRadius: 34,
  sightings: 6,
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
