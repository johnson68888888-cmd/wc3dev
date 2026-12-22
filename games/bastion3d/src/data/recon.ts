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
  outbound: 0.65,
  claimRange: 36,
  rendezvous: 30,
  arc: 0.48,
  skim: 0.7,
  reach: 0.85,
  huntHealth: 0.35,
  opening: 45,
  readyRadius: 39,
  huntMin: 4,
  rifles: 8,
  battery: 5,
  huntGuard: 3,
  huntWindow: 185,
  huntInterval: 208,
  huntRecall: 110,
  reacquire: 7,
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
  sweepWidth: 24,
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

export const HIRE_PLAN = {
  company: 6,
  hallRings: [17, 23, 19, 7, 8, 12, 14, 21, 10, 13, 16, 18, 20, 22, 15, 24, 25],
  contractGuard: 4,
  contractCycle: 180,
  contractWindow: 158,
} as const;
