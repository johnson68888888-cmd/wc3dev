// Where a machine stands and how it is turned, now and a step ago, so that the picture can lie between the two.
import { UNIT, type UnitId } from '../data/sky-units.ts';
import { nearestFree } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock, SLIDE, slideBody } from '../world/grid.ts';

/** Radius of the ground a running machine needs free (m), whatever its body. */
const FEET = 0.4;

export class Posture {
  id: UnitId;
  /** Its key as a foe while a soldier or a zombie row lives for it, 0 in the lab. */
  key = 0;
  x: number;
  z: number;
  yaw: number;
  /** Where it was a step ago. */
  px: number;
  pz: number;
  pyaw: number;
  home: { x: number; z: number; yaw: number };
  /** Height of the floor it stands on above the ground. */
  rise = 0;

  constructor(id: UnitId, x: number, z: number, yaw: number) {
    this.id = id;
    this.x = this.px = x;
    this.z = this.pz = z;
    this.yaw = this.pyaw = yaw;
    this.home = { x, z, yaw };
  }
  get def(): (typeof UNIT)[UnitId] {
    return UNIT[this.id];
  }
  /** Moves it by (dx, dz) on its own feet; a machine in a match (`key`) stops at walls and trees. */
  shift(dx: number, dz: number): void {
    if (!this.key) {
      this.x += dx;
      this.z += dz;
      return;
    }
    [SLIDE[0], SLIDE[1], SLIDE[2], SLIDE[3], SLIDE[4]] = [this.x, this.z, dx, dz, FEET];
    slideBody();
    [this.x, this.z] = SLIDE;
  }
  /** Comes down at (x, z), or on the nearest ground where one can stand. */
  alight(x: number, z: number): void {
    const c = this.key ? cellIdx(x, z) : -1;
    const free = c >= 0 && gBlock[c] !== CELL.free ? nearestFree(c) : -1;
    this.x = free < 0 ? x : cellX(free);
    this.z = free < 0 ? z : cellZ(free);
  }
  /** World point of the art's (ahead, up, right) metres, up from the ground. */
  spot(p: readonly number[]): [number, number, number] {
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return [this.x + s * p[0] - c * p[2], p[1], this.z + c * p[0] + s * p[2]];
  }
}
