// Aim in simulation time. Only scan on acquisition and release, never every frame of the draw.
import { CATAPULT_DRAW, catapultMount, COAST_GUN as gun } from '../data/shots.ts';
import { G } from '../sim/game-state.ts';
import { groundY } from '../world/heights.ts';
import type { Building } from './buildings.ts';

export function traverseTime(b: Building): number {
  return b.def.key === 'catapult' ? CATAPULT_DRAW : b.def.key === 'dock' ? gun.draw : 0;
}
export function launchX(b: Building): number {
  return (
    b.x + (b.def.key === 'dock' ? gun.x + gun.out * Math.sin(b.aimYaw) : catapultMount(b.lv > 1).z * Math.sin(b.aimYaw))
  );
}
export function launchZ(b: Building): number {
  return (
    b.z + (b.def.key === 'dock' ? gun.z + gun.out * Math.cos(b.aimYaw) : catapultMount(b.lv > 1).z * Math.cos(b.aimYaw))
  );
}
export function winding(b: Building, x: number, z: number): boolean {
  const dock = b.def.key === 'dock';
  const yaw = Math.atan2(x - b.x - (dock ? gun.x : 0), z - b.z - (dock ? gun.z : 0));
  const turn = Math.cos(yaw - b.aimYaw);
  b.aimYaw = yaw;
  if (b.castAt === undefined || turn < 0.87) {
    b.castAt = G.time + traverseTime(b);
    b.cd = traverseTime(b);
    return true;
  }
  b.castAt = undefined;
  b.shotT = G.time;
  return false;
}
// The projectile store adds terrain height at the muzzle. The pier stands on the building's foundation.
export function launchHeight(b: Building): number {
  const h = stoneHeight(b);
  return b.def.key === 'dock' ? h + groundY(b.x, b.z) - groundY(launchX(b), launchZ(b)) : h;
}
export function stoneHeight(b: Building): number {
  if (b.def.key === 'dock') return gun.deck + gun.bore;
  const m = catapultMount(b.lv > 1);
  return m.y + m.length;
}
