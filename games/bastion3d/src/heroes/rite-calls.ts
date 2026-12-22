// How the rest of the game asks for a hero's great cast. The stage that draws them (hero-rites.ts) waits for its models
// and signs in here when it is ready, so the modules that only call it never wait.
import type { RiteKind } from '../data/hero-rites.ts';

export interface RiteStage {
  start(kind: RiteKind, x: number, z: number, r: number, yaw: number, high: number, power: number): void;
  scorch(x: number, z: number, r: number): void;
  freeze(x: number, z: number, r: number): void;
  clang(x: number, z: number): void;
  clear(): void;
}
let stage: RiteStage | undefined;
export const openRites = (s: RiteStage): void => {
  stage = s;
};

/** Starts a rite at (x, z): `r` its radius or length, `high` where it starts above the ground. */
export function startRite(kind: RiteKind, x: number, z: number, r: number, yaw = 0, high = 0, power = 1): void {
  stage?.start(kind, x, z, r, yaw, high, power);
}
/** A stone of the fire rain struck (x, z): the ground there burns, then lies black. */
export const scorchSpot = (x: number, z: number, r: number): void => stage?.scorch(x, z, r);
/** The cold of the grave freezes the ground round (x, z), `r` metres wide. */
export const freezeSpot = (x: number, z: number, r: number): void => stage?.freeze(x, z, r);
/** A zombie at (x, z) beat on the iron guard's shields. */
export const shieldClang = (x: number, z: number): void => stage?.clang(x, z);
/** New game: nothing left. */
export const heroRitesReset = (): void => stage?.clear();
