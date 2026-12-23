// A tower at work: it picks a foe, turns its turret (never its base) onto it, lifts its barrel and runs one firing
// cycle. Everything on screen is read from this state.
import { SUPPLY, type Supply } from '../data/sky-lab.ts';
import { MOUTH, TOWER, type TowerId } from '../data/sky-war.ts';
import { HUMAN } from '../sim/faction.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { nearest } from './blows.ts';
import { ACTIONS } from './tower-acts.ts';
import type { By } from './war.ts';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Lowest and highest a barrel may point (rad). */
const TILT = [-0.3, 0.42] as const;

export class Tower {
  readonly id: TowerId;
  readonly x: number;
  readonly z: number;
  readonly y: number;
  readonly by: By;
  /** Heading of the turret in the world, lift of the barrel (rad). */
  yaw: number;
  pitch = 0;
  /** Seconds into the firing cycle, -1: at rest. */
  t = -1;
  /** The same second as the picture shows it, which runs a little behind the step. */
  shown = -1;
  /** Seconds since the last cycle began. */
  since = 99;
  mark = 0;
  /** Where it aims. */
  readonly aim = { x: 0, y: 0, z: 0 };
  supply: Supply = 'on';
  /** Turns of the barrels or rings, and how fast (turns / s). */
  spin = 0;
  rate = 0;
  /** Shots of this cycle already loosed. */
  shots = 0;
  /** Holds fire: only its idle motion runs. */
  calm = false;

  constructor(id: TowerId, x: number, z: number, yaw: number, f: number = HUMAN) {
    this.id = id;
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.y = groundY(x, z) - 0.04;
    this.by = { f, who: 0, key: 0, atk: 'normal' };
  }
  /** World point of a spot given ahead, up and to the right of the foot, at the turret's heading and pitch. */
  spot(p: readonly [number, number, number], pitch = this.pitch): [number, number, number] {
    const { hinge } = MOUTH[this.id];
    const [a, u] = [p[0] - hinge[0], p[1] - hinge[1]];
    const ahead = hinge[0] + a * Math.cos(pitch) - u * Math.sin(pitch);
    const up = hinge[1] + a * Math.sin(pitch) + u * Math.cos(pitch);
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return [this.x + s * ahead - c * p[2], this.y + up, this.z + c * ahead + s * p[2]];
  }
  mouth(k = 0): [number, number, number] {
    return this.spot(MOUTH[this.id].mouths[k]);
  }
  /** Whether the barrel may still follow its mark: the heavy guns lock on before they fire. */
  private get tracking(): boolean {
    const { fire } = TOWER[this.id];
    if (this.t < 0) return true;
    if (this.id === 'T10') return this.t < fire[0] - 0.45;
    if (this.id === 'T03' || this.id === 'T06') return this.t < fire[0] - 0.12;
    return true;
  }
  private seek(): void {
    const { range } = TOWER[this.id];
    let q = foe(this.mark);
    const far = !q || Math.hypot(q.x - this.x, q.z - this.z) > range + 2;
    if (far && this.tracking) {
      this.mark = nearest(this.by, this.x, this.z, range, 3);
      q = foe(this.mark);
    }
    if (!q || !this.tracking) return;
    Object.assign(this.aim, { x: q.x, y: groundY(q.x, q.z) + q.y, z: q.z });
  }
  /** Turns towards the aim; returns how far off it still is. */
  private point(dt: number): number {
    const { turn } = TOWER[this.id];
    if (!turn) return 0;
    const { aim } = this;
    const off = wrap(Math.atan2(aim.x - this.x, aim.z - this.z) - this.yaw);
    const { hinge, mouths } = MOUTH[this.id];
    const d = Math.hypot(aim.x - this.x, aim.z - this.z) - hinge[0];
    const want = Math.atan2(aim.y - this.y - mouths[0][1], Math.max(2, d));
    if (this.tracking) {
      this.yaw += Math.sign(off) * Math.min(Math.abs(off), turn * dt * Math.min(1, 0.25 + Math.abs(off) * 3));
      const lift = Math.min(TILT[1], Math.max(TILT[0], want));
      this.pitch += (lift - this.pitch) * Math.min(1, dt * 5);
    }
    return Math.abs(off);
  }
  /** Runs `dt` seconds at its supply. */
  step(dt: number): void {
    const run = SUPPLY[this.supply].run;
    const act = ACTIONS[this.id];
    if (!run) {
      // without current the cycle dies and the barrel sinks
      this.t = -1;
      this.pitch += (-0.16 - this.pitch) * Math.min(1, dt * 1.2);
      act.turn(this, dt, 0);
      return;
    }
    const rush = this.supply === 'over' ? 1.45 : 1;
    const go = dt * rush;
    this.since += go;
    if (!this.calm) this.seek();
    const ready = !!foe(this.mark);
    const off = ready || this.t >= 0 ? this.point(go) : 1;
    if (this.t < 0 && ready && off < 0.06 && !this.calm) {
      this.t = 0;
      this.since = 0;
      this.shots = 0;
    }
    if (this.t >= 0) {
      const was = this.t;
      this.t += go;
      act.fire(this, was, this.t);
      if (this.t >= TOWER[this.id].cycle) this.t = -1;
    }
    act.turn(this, go, run);
  }
}
