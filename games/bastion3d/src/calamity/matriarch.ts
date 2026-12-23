// The matriarch in the fight: how she moves over and under the ground, when her moves begin and end, and how she is
// hurt, broken off and killed. What each move does to its victims is in matriarch-acts.ts.
import {
  BITE,
  BREAK,
  BURROW,
  HUNGER,
  JAWS,
  MATRIARCH,
  MATRIARCH_MOVES,
  type MatriarchMove,
  matriarchClip,
  SWEEP,
} from '../data/calamity-matriarch.ts';
import { ARENA, callOff, type Omen } from './arena.ts';
import { bear } from './husk.ts';
import { duringMove, landMove } from './matriarch-acts.ts';
import { practise } from './matriarch-drills.ts';
import { chooseMove } from './matriarch-wits.ts';
import { alivePrey, nearestPrey, type Prey, thickOf } from './prey.ts';

export type MatriarchDrill =
  MatriarchMove | 'free' | 'idle' | 'alert' | 'walk' | 'turn' | 'hurt' | 'broken' | 'death' | 'birth';
const STILL = ['Idle', 'Alert', 'Walk'];
const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Seconds she lies dead before the lab stands her up again. */
const RISE = 5;

export class Matriarch {
  x: number;
  z: number;
  yaw: number;
  px: number;
  pz: number;
  pyaw: number;
  readonly home: { x: number; z: number; yaw: number };
  clip = 'Idle';
  /** Seconds into the clip, and a step ago. */
  t = 0;
  hp: number = MATRIARCH.hp;
  mark: Prey | undefined;
  /** Where the running move is aimed, and where a dive went in. */
  readonly aim = { x: 0, z: 0 };
  readonly gate = { x: 0, z: 0 };
  drill: MatriarchDrill = 'free';
  hunger = 0;
  frenzy = 0;
  /** Everything of hers still going on in the world; it is cut when she is broken off. */
  pending: Omen[] = [];
  /** Metres walked, for the gait. */
  walked = 0;
  private readonly ready = new Map<MatriarchMove, number>();
  rest = 0;
  private sore = 0;
  private calm = 9;

  constructor(x: number, z: number, yaw: number) {
    this.x = this.px = x;
    this.z = this.pz = z;
    this.yaw = this.pyaw = yaw;
    this.home = { x, z, yaw };
  }
  get down(): boolean {
    return this.clip === 'Death';
  }
  get buried(): boolean {
    return this.clip === 'Under';
  }
  get still(): boolean {
    return STILL.includes(this.clip);
  }
  /** Raging makes her bites faster. */
  get rate(): number {
    return this.clip === 'Bite' && this.frenzy > 0 ? HUNGER.rate : 1;
  }
  waits(move: MatriarchMove): number {
    return Math.max(0, (this.ready.get(move) ?? 0) - ARENA.time);
  }
  /** World point of the art's (ahead, up, right) metres. */
  spot(p: readonly number[]): [x: number, y: number, z: number] {
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return [this.x + s * p[0] - c * p[2], p[1], this.z + c * p[0] + s * p[2]];
  }
  begin(clip: string): void {
    this.clip = clip;
    this.t = 0;
    this.pending = [];
    this.sore = 0;
  }
  /** Something of hers that must stop with her. */
  own(o: Omen): Omen {
    this.pending.push(o);
    return o;
  }
  take(dmg: number): void {
    if (this.down || this.buried) return;
    this.hp -= dmg;
    this.sore += dmg;
    this.calm = 0;
    if (this.hp <= 0) this.fall();
    else if (this.sore > MATRIARCH.hp * BREAK && (this.clip === 'Siphon' || this.clip === 'Spit')) this.breakOff();
    else if (this.sore > MATRIARCH.hp * 0.05 && this.still) this.begin('Hurt');
  }
  private cut(): void {
    callOff(this);
    for (const o of this.pending) o.cut ??= ARENA.time;
  }
  fall(): void {
    this.cut();
    this.begin('Death');
  }
  breakOff(): void {
    if (this.down || this.buried) return;
    this.cut();
    this.begin('Stagger');
  }
  heal(by: number): void {
    if (this.down) return;
    const got = Math.min(by, MATRIARCH.hp - this.hp);
    this.hp += got;
    ARENA.healed += got;
  }
  /** One swallowed meal. Three, or a deep wound, wake the hunger. */
  feed(): void {
    if (this.frenzy <= 0) this.hunger = Math.min(HUNGER.full, this.hunger + 1);
  }
  /** Turns towards (x, z); returns what is left to turn. */
  face(x: number, z: number, dt: number, quick = 1): number {
    const off = wrapAngle(Math.atan2(x - this.x, z - this.z) - this.yaw);
    this.yaw += Math.sign(off) * Math.min(Math.abs(off), MATRIARCH.turn * quick * dt);
    return Math.abs(off);
  }
  step(dt: number): void {
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    const was = this.t;
    this.t += dt * this.rate;
    this.rest -= dt;
    this.calm += dt;
    this.frenzy = Math.max(0, this.frenzy - dt);
    if (this.still) this.think(dt);
    else if (this.buried) this.pass();
    else this.act(was, dt);
  }
  private act(was: number, dt: number): void {
    const { seconds, hits = [] } = matriarchClip(this.clip);
    this.follow(dt, hits[0] ?? 0);
    duringMove(this, was, dt);
    for (const [k, h] of hits.entries()) if (was < h && this.t >= h) landMove(this, k);
    if (this.t >= seconds) this.finish();
  }
  private pass(): void {
    if (this.t >= BURROW.under) this.rise();
  }
  private finish(): void {
    if (this.down) {
      if (this.t > matriarchClip('Death').seconds + RISE) this.renew();
      return;
    }
    if (this.clip !== 'Dive') this.rest = this.drill === 'free' ? MATRIARCH.rest : 0.8;
    this.begin(this.clip === 'Dive' ? 'Under' : 'Idle');
  }
  /** She keeps turning after her mark until shortly before the first blow falls. */
  private follow(dt: number, hit: number): void {
    const { mark } = this;
    const until = this.clip === 'Dive' ? BURROW.lock : hit - 0.12;
    if (!mark || this.t >= until || !alivePrey(mark) || this.clip === 'Sweep' || this.clip === 'Breach') return;
    const { x, z } = this.clip === 'Dive' || this.clip === 'Devour' ? thickOf(mark) : (mark.s ?? mark);
    if (this.clip === 'Devour') this.aimJaws();
    else Object.assign(this.aim, { x, z });
    this.face(x, z, dt, 0.8);
  }
  /** Where the ground will open: the thickest of the crowd, within what her neck can reach. */
  aimJaws(): void {
    const { mark } = this;
    if (!mark) return;
    const { x, z } = thickOf(mark);
    const d = Math.min(JAWS.far, Math.max(JAWS.near, Math.hypot(x - this.x, z - this.z)));
    this.aim.x = this.x + Math.sin(this.yaw) * d;
    this.aim.z = this.z + Math.cos(this.yaw) * d;
  }
  /** Out of the ground under whoever she went for; she comes to rest a body's length beyond. */
  private rise(): void {
    const { at = [] } = matriarchClip('Breach');
    const back = -at[0][0];
    if (Math.hypot(this.aim.x - this.gate.x, this.aim.z - this.gate.z) > 1)
      this.yaw = Math.atan2(this.aim.x - this.gate.x, this.aim.z - this.gate.z);
    this.x = this.aim.x + Math.sin(this.yaw) * back;
    this.z = this.aim.z + Math.cos(this.yaw) * back;
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    this.begin('Breach');
  }
  private renew(): void {
    Object.assign(this, this.home);
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    this.hp = MATRIARCH.hp;
    this.hunger = this.frenzy = 0;
    this.begin('Idle');
  }
  stand(clip = 'Idle'): void {
    if (this.clip !== clip) this.begin(clip);
  }
  /** Walks towards (x, z), and only as fast as she already faces it. */
  go(x: number, z: number, dt: number): void {
    const off = this.face(x, z, dt);
    const by = MATRIARCH.speed * (this.frenzy > 0 ? 1.35 : 1) * dt * Math.max(0, Math.cos(off));
    this.x += Math.sin(this.yaw) * by;
    this.z += Math.cos(this.yaw) * by;
    // turning on the spot still takes steps
    this.walked += Math.max(by, Math.min(off, 1) * 1.3 * dt);
    this.stand('Walk');
  }
  start(move: MatriarchMove): void {
    this.ready.set(move, ARENA.time + MATRIARCH_MOVES[move].wait);
    if (this.mark) Object.assign(this.aim, { x: this.mark.x, z: this.mark.z });
    if (move === 'Burrow') this.begin('Dive');
    else this.begin(move);
    if (move === 'Devour') this.aimJaws();
    if (move === 'Frenzy') this.hunger = 0;
  }
  private think(dt: number): void {
    if (this.calm > 8 && this.drill === 'free') this.heal(MATRIARCH.hp * 0.02 * dt);
    this.mark = nearestPrey(this.x + Math.sin(this.yaw) * 6, this.z + Math.cos(this.yaw) * 6, MATRIARCH.sight);
    if (this.drill === 'free') this.hunt(dt);
    else practise(this, this.drill, dt);
  }
  distance(p: Prey): number {
    return Math.max(0, Math.hypot(p.x - this.x, p.z - this.z) - p.r);
  }
  hunt(dt: number): void {
    const { mark } = this;
    if (!mark) {
      this.back(dt);
      return;
    }
    const move = this.rest <= 0 ? chooseMove(this, mark) : undefined;
    if (move) this.start(move);
    else if (this.distance(mark) > BITE.reach * 0.92) this.go(mark.x, mark.z, dt);
    else if (this.face(mark.x, mark.z, dt) > 0.2) this.go(mark.x, mark.z, dt);
    else this.stand();
  }
  /** Angle from where she faces to p. */
  bearing(p: Prey): number {
    return wrapAngle(Math.atan2(p.x - this.x, p.z - this.z) - this.yaw);
  }
  /** To the side of her or behind, where the mouth does not reach. */
  behind(p: Prey): boolean {
    return Math.abs(this.bearing(p)) > SWEEP.dead;
  }
  back(dt: number): void {
    const { x, z, yaw } = this.home;
    if (Math.hypot(x - this.x, z - this.z) > 1.5) this.go(x, z, dt);
    else if (this.face(this.x + Math.sin(yaw), this.z + Math.cos(yaw), dt) < 0.05) this.stand();
  }
}
export const HUNTERS: Matriarch[] = [];
export function stepHunters(dt: number): void {
  for (const m of HUNTERS) {
    bear(m);
    m.step(dt);
  }
}
