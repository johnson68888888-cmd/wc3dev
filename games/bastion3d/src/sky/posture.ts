// Where a machine stands and how it is turned, now and a step ago, so that the picture can lie between the two.
import { UNIT, type UnitId } from '../data/sky-units.ts';

export class Posture {
  id: UnitId;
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
  /** World point of the art's (ahead, up, right) metres, up from the ground. */
  spot(p: readonly number[]): [number, number, number] {
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return [this.x + s * p[0] - c * p[2], p[1], this.z + c * p[0] + s * p[2]];
  }
}
