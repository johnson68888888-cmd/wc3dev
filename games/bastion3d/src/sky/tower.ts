// A tower at work: it picks a foe, turns its turret (never its base) onto it, lifts its barrel and runs one firing
// cycle. Everything on screen is read from this state.

import { OVERLOAD } from '../data/sky-grid.ts';
import { SUPPLY, type Supply } from '../data/sky-lab.ts';
import { FORGE_SIZE } from '../data/sky-units.ts';
import { MOUTH, TOWER, type TowerId } from '../data/sky-war.ts';
import { HUMAN } from '../sim/faction.ts';
import { foe, foesNear, houseNear } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { clearLine, inSight } from '../world/vision.ts';
import { ACTIONS } from './tower-acts.ts';
import type { By } from './war.ts';

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Lowest and highest a barrel may point (rad). */
const TILT = [-0.3, 0.42] as const;
/** Seconds between two looks round while nobody is in reach. */
const LOOK = 0.25;
/** They loose upward and need no clear line. */
const LOFTED: ReadonlySet<TowerId> = new Set(['T04', 'T05', 'T07', 'T08', 'T09']);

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
  /** The building it stands in (-1: a lab's), and what research makes of its blows, its reach and its pace. */
  own = -1;
  might = 1;
  far = 1;
  pace = 1;
  /** Seconds until it looks round again. */
  private look = 0;

  constructor(id: TowerId, x: number, z: number, yaw: number, f: number = HUMAN) {
    this.id = id;
    this.x = x;
    this.z = z;
    this.yaw = yaw;
    this.y = groundY(x, z) - 0.04;
    this.by = { f, who: 0, key: 0, atk: TOWER[id].atk };
  }
  /**
   * World point of a spot given ahead, up and to the right of the foot in metres of the model, at the turret's heading
   * and pitch.
   */
  spot(p: readonly [number, number, number], pitch = this.pitch): [number, number, number] {
    const { hinge } = MOUTH[this.id];
    const [a, u] = [p[0] - hinge[0], p[1] - hinge[1]];
    const ahead = (hinge[0] + a * Math.cos(pitch) - u * Math.sin(pitch)) * FORGE_SIZE;
    const up = (hinge[1] + a * Math.sin(pitch) + u * Math.cos(pitch)) * FORGE_SIZE;
    const right = p[2] * FORGE_SIZE;
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return [this.x + s * ahead - c * right, this.y + up, this.z + c * ahead + s * right];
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
  get range(): number {
    return TOWER[this.id].range * this.far;
  }
  get dmg(): number {
    return TOWER[this.id].dmg * this.might;
  }
  /** A building's tower strikes what its side can see and, unless it lofts its shot, has a clear line to. */
  private open(x: number, z: number): boolean {
    return this.own < 0 || (inSight(x, z) && (LOFTED.has(this.id) || clearLine(this.x, this.z, x, z, this.own)));
  }
  /** The nearest foe it may fire at, else an enemy building; its key or 0. */
  private pick(): number {
    const { x, z, range } = this;
    let best = range;
    let key = 0;
    for (const q of foesNear(this.by.f, x, z, range)) {
      const d = Math.hypot(q.x - x, q.z - z);
      if (d >= best || d < 3 || !this.open(q.x, q.z)) continue;
      best = d;
      key = q.key;
    }
    return key || (this.own < 0 ? 0 : houseNear(this.by.f, x, z, range));
  }
  private seek(dt: number): void {
    let q = foe(this.mark);
    const far = !q || Math.hypot(q.x - this.x, q.z - this.z) - q.r > this.range + 2;
    this.look -= dt;
    if (far && this.tracking && (q || this.look <= 0)) {
      this.mark = this.pick();
      this.look = LOOK;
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
    const d = Math.hypot(aim.x - this.x, aim.z - this.z) - hinge[0] * FORGE_SIZE;
    const want = Math.atan2(aim.y - this.y - mouths[0][1] * FORGE_SIZE, Math.max(2, d));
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
    const go = dt * this.pace * (this.supply === 'over' ? OVERLOAD.rush : 1);
    this.since += go;
    if (!this.calm) this.seek(go);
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
