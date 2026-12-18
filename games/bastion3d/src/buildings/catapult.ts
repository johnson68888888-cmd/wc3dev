// Aim in simulation time. Only scan on acquisition and release, never every frame of the draw.
import { CATAPULT_DRAW, catapultMount } from '../data/shots.ts';
import { G } from '../sim/game-state.ts';
import type { Building } from './buildings.ts';

export function winding(b: Building, x: number, z: number): boolean {
  const yaw = Math.atan2(x - b.x, z - b.z);
  const turn = Math.cos(yaw - b.aimYaw);
  b.aimYaw = yaw;
  if (b.castAt === undefined || turn < 0.87) {
    b.castAt = G.time + CATAPULT_DRAW;
    b.cd = CATAPULT_DRAW;
    return true;
  }
  b.castAt = undefined;
  b.shotT = G.time;
  return false;
}
export function stoneHeight(b: Building): number {
  const m = catapultMount(b.lv > 1);
  return m.y + m.length;
}
