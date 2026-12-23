// A two-jointed crane arm: it turns on its foot, leans, and bends its elbow so that its tool is where it is wanted.
import * as T from 'three/webgpu';
import type { Machine } from './machine.ts';

type P3 = readonly [number, number, number];
const X = new T.Vector3(1, 0, 0);
const Y = new T.Vector3(0, 1, 0);
const spare = new T.Vector3();

export class Arm {
  /** Turn of the foot, lean of the arm, bend of the elbow (rad). */
  private readonly bend = [0, 0, 0];
  private readonly m: Machine;
  private readonly names: readonly [arm: string, fore: string];
  private readonly tool: T.Vector3;
  private readonly foot: T.Vector3;
  private readonly elbow: T.Vector3;

  private readonly stiff: number;

  /** `tool`: the working point in the forearm's axes. `stiff`: how unwillingly the elbow bends. */
  constructor(m: Machine, names: readonly [arm: string, fore: string], tool: P3, stiff = 0.02) {
    this.stiff = stiff;
    this.m = m;
    this.names = names;
    this.tool = new T.Vector3(...tool);
    this.foot = m.pivot(names[0]);
    this.elbow = m.pivot(names[1]);
  }
  private miss(b: readonly number[], to: P3): number {
    spare.copy(this.tool).applyAxisAngle(X, b[2]).add(this.elbow);
    spare.applyAxisAngle(X, b[1]).applyAxisAngle(Y, b[0]).add(this.foot);
    const far = (spare.x - to[0]) ** 2 + (spare.y - to[1]) ** 2 + (spare.z - to[2]) ** 2;
    return far + 0.02 * (b[0] ** 2 + b[1] ** 2) + this.stiff * b[2] ** 2;
  }
  /** Bends towards `to`, in metres from the machine's foot. */
  reach(to: P3): void {
    const { bend } = this;
    let step = 0.12;
    for (let n = 0; n < 26 && step > 0.002; n++) {
      let better = false;
      for (let k = 0; k < 3; k++)
        for (const s of [step, -step]) {
          const now = this.miss(bend, to);
          bend[k] += s;
          if (this.miss(bend, to) < now) better = true;
          else bend[k] -= s;
        }
      if (!better) step *= 0.5;
    }
    this.m.pose(this.names[0], [bend[1], bend[0], 0]);
    this.m.pose(this.names[1], [bend[2], 0, 0]);
  }
}
