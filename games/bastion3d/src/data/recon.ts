// The patrol radius is a destination, never a grant of sight.
import type { BuildingKey } from './buildings.ts';
export const RECON = {
  distance: 84,
  returnMargin: 7,
  reserve: 4,
  scoutStart: 12,
  /** no patrol before this wave: strangers on the road wake the sleepers and lead them home to a town without guns */
  scoutWave: 3,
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
  /** a scout walks round whatever it sees this near ahead: past the reach of a sleeper's senses (ZOMBIE.wakeSoldier) */
  avoid: 16,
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
/** Crews for landmarks (ai/claim.ts), from `wave` on: sooner the few soldiers there are guard the growing town. One
 *  takes a free landmark while `home` others stay and `margin` seconds are left. A raid on a hall's guards is `edge`
 *  times their power, leaves `keep` of the army at home, gathers `muster` m short of the hall (`most` of it within
 *  `circle` m), fights whoever stands within `guards` m of it and gives up below `fold` times their power or after
 *  `patience` seconds. Who has less than `health` of its life stays, below `flee` it turns back. */
export const CLAIM = {
  range: 170,
  home: 2,
  margin: 6,
  wave: 3,
  edge: 1.6,
  keep: 0.4,
  muster: 32,
  guards: 24,
  circle: 10,
  most: 0.7,
  fold: 0.5,
  patience: 150,
  health: 0.7,
  flee: 0.35,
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
