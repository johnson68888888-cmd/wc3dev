// Simulation events: sim code emits numbers here; present.js turns them into effects, sounds and messages.
import { createEvents } from '@wc3dev/core';

/** Event kinds. Payload per kind: (x, y, z, v, id); unused fields are 0. */
export const E = {
  /** x, z */
  zombieWake: 1,
  /** x, y = hit height, z, v = damage, id = zombie type */
  zombieHit: 2,
  /** x, z, v = corpse decal size, id = zombie type */
  zombieDie: 3,
  /** x, z */
  soldierHit: 4,
  /** x, z: a fallen soldier rose as a walker */
  soldierRise: 5,
  /** x, y, z = muzzle */
  sniperShot: 6,
  /** id = unit kind index in UDEF */
  trained: 7,
  /** v = arrow scale */
  projFired: 8,
  /** x, z, v = splash radius */
  splash: 9,
  /** id = building id (construction started) */
  placed: 10,
  /** id = building id, v = damage */
  bldHit: 11,
  /** id = building id */
  bldDestroyed: 12,
  /** id = building id (one upgrade level, or one wall segment) */
  upgraded: 13,
  /** v = segments / buildings done, id = how many were asked (v < id: ran out of money) */
  wallsUpgraded: 14,
  repairsStarted: 15,
  /** v = wave number (1-based), x = zombie count, id = bitmask of sides (bit 0 east .. 3 north) */
  waveStart: 16,
  /** v = number of the coming wave */
  waveWarn: 17,
  bossSpawn: 18,
  /** x, z = foot */
  bossStep: 19,
  /** x, z = fist */
  bossImpact: 20,
  bossRoar: 21,
  /** x, y, z = mouth, v = facing yaw */
  bossBreath: 22,
  bossDie: 23,
  /** v = 1 win, 0 loss */
  gameOver: 24,
  /** id = building id (torn down by the player) */
  demolished: 25,
} as const;
export type EventKind = (typeof E)[keyof typeof E];

/** Cleared at the start of every sim step; the presenter drains it after the step. */
export const EV = createEvents(1024);
