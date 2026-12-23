// What all calamities do alike in the fight: how one walks, turns, takes wounds, begins and ends its moves, falls and
// is stood up again. What its moves do to their victims is each one's own.
import { BREAK, type CalamityClip, calamityClip, type Nature } from '../data/calamity.ts';
import { ARENA, callOff, type Omen } from './arena.ts';
import { practise } from './drills.ts';
import { bear } from './husk.ts';
import { LENS } from './lens.ts';
import { alivePrey, nearestPrey, type Prey, whereIs } from './prey.ts';

/** What the lab may ask of any of them, beside a move by its name. */
export type Bearing = 'free' | 'idle' | 'alert' | 'walk' | 'turn' | 'hurt' | 'broken' | 'death' | 'birth' | 'awaken';
const STILL = ['Idle', 'Alert', 'Walk', 'Brood'];
const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Seconds it lies dead before the lab stands it up again. */
const RISE = 5;

export abstract class Calamity {
  nature: Nature;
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
  hp: number;
  mark: Prey | undefined;
  /** Where the running move is aimed. */
  readonly aim = { x: 0, z: 0 };
  drill = 'free';
  /** Everything of its own still going on in the world; it is cut when it is broken off. */
  pending: Omen[] = [];
  /** Metres walked, for the gait. */
  walked = 0;
  private readonly ready = new Map<string, number>();
  rest = 0;
  protected sore = 0;
  private calm = 9;

  constructor(nature: Nature, x: number, z: number, yaw: number) {
    this.nature = nature;
    this.hp = nature.hp;
    this.x = this.px = x;
    this.z = this.pz = z;
    this.yaw = this.pyaw = yaw;
    this.home = { x, z, yaw };
  }
  get down(): boolean {
    return this.clip === 'Death';
  }
  get buried(): boolean {
    return false;
  }
  get still(): boolean {
    return STILL.includes(this.clip);
  }
  /** How fast its clip runs, and how much faster than usual it walks. */
  get rate(): number {
    return 1;
  }
  get haste(): number {
    return 1;
  }
  clipOf(clip = this.clip): CalamityClip {
    return calamityClip(this.nature.id, clip);
  }
  waits(move: string): number {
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
  /** Something of its own that must stop with it. */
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
    else if (this.sore > this.nature.hp * BREAK && this.nature.frail.includes(this.clip)) this.breakOff();
    else if (this.sore > this.nature.hp * 0.05 && this.still) this.begin('Hurt');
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
    const got = Math.min(by, this.nature.hp - this.hp);
    this.hp += got;
    ARENA.healed += got;
  }
  /** Turns towards (x, z); returns what is left to turn. */
  face(x: number, z: number, dt: number, quick = 1): number {
    const off = wrapAngle(Math.atan2(x - this.x, z - this.z) - this.yaw);
    this.yaw += Math.sign(off) * Math.min(Math.abs(off), this.nature.turn * quick * dt);
    return Math.abs(off);
  }
  step(dt: number): void {
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    const was = this.t;
    this.t += dt * this.rate;
    this.rest -= dt;
    this.calm += dt;
    if (this.still) this.think(dt);
    else this.act(was, dt);
  }
  protected act(was: number, dt: number): void {
    const { seconds, hits = [] } = this.clipOf();
    this.follow(dt, hits[0] ?? 0);
    this.during(was, dt);
    for (const [k, h] of hits.entries()) if (was < h && this.t >= h) this.land(k);
    if (this.t >= seconds) this.finish();
  }
  protected finish(): void {
    if (this.down) {
      if (this.t > this.clipOf('Death').seconds + RISE) this.renew();
      return;
    }
    this.rest = this.drill === 'free' ? this.nature.rest : 0.8;
    this.begin('Idle');
  }
  /** Goes on turning after its mark until shortly before the first blow falls. */
  protected follow(dt: number, hit: number): void {
    const { mark } = this;
    if (!mark || this.t >= hit - 0.12 || !alivePrey(mark)) return;
    const { x, z } = whereIs(mark);
    Object.assign(this.aim, { x, z });
    this.face(x, z, dt, 0.8);
  }
  protected renew(): void {
    Object.assign(this, this.home);
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    this.hp = this.nature.hp;
    this.begin('Idle');
  }
  stand(clip = 'Idle'): void {
    if (this.clip !== clip) this.begin(clip);
  }
  /** Walks towards (x, z), and only as fast as it already faces it. */
  go(x: number, z: number, dt: number): void {
    const off = this.face(x, z, dt);
    const by = this.nature.speed * this.haste * dt * Math.max(0, Math.cos(off));
    this.x += Math.sin(this.yaw) * by;
    this.z += Math.cos(this.yaw) * by;
    // turning on the spot still takes steps
    this.walked += Math.max(by, Math.min(off, 1) * 1.3 * dt);
    this.stand('Walk');
  }
  start(move: string): void {
    this.ready.set(move, ARENA.time + this.nature.moves[move].wait);
    if (this.mark) Object.assign(this.aim, { x: this.mark.x, z: this.mark.z });
    this.begin(move);
  }
  protected think(dt: number): void {
    if (this.calm > 8 && this.drill === 'free') this.heal(this.nature.hp * 0.02 * dt);
    this.mark = nearestPrey(
      this.x + Math.sin(this.yaw) * 6,
      this.z + Math.cos(this.yaw) * 6,
      this.nature.sight / LENS.k,
    );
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
    const move = this.rest <= 0 ? this.choose(mark) : undefined;
    if (move) this.start(move);
    else if (this.distance(mark) > this.nature.close) this.go(mark.x, mark.z, dt);
    else if (this.face(mark.x, mark.z, dt) > 0.2) this.go(mark.x, mark.z, dt);
    else this.stand();
  }
  /** Angle from where it faces to p. */
  bearing(p: Prey): number {
    return wrapAngle(Math.atan2(p.x - this.x, p.z - this.z) - this.yaw);
  }
  back(dt: number): void {
    const { x, z, yaw } = this.home;
    if (Math.hypot(x - this.x, z - this.z) > 1.5) this.go(x, z, dt);
    else if (this.face(this.x + Math.sin(yaw), this.z + Math.cos(yaw), dt) < 0.05) this.stand();
  }
  /** Goes up to its mark for the drill of one move. */
  approach(move: string, dt: number): void {
    const { mark } = this;
    const { x, z } = this.home;
    if (!mark || Math.hypot(x - this.x, z - this.z) > 30) this.back(dt);
    else if (this.distance(mark) > this.near(move)) this.go(mark.x, mark.z, dt);
    else if (this.face(mark.x, mark.z, dt) > 0.08) this.go(mark.x, mark.z, dt);
    else this.start(move);
  }
  /** Takes on its second form, if it has one. */
  awaken(): void {}
  /** From how far it starts `move`. */
  protected abstract near(move: string): number;
  /** Its best move in a free fight now, if any. */
  protected abstract choose(mark: Prey): string | undefined;
  /** What blow `k` of the clip does, and what goes on between the blows. */
  protected abstract land(k: number): void;
  protected abstract during(was: number, dt: number): void;
  /** One step of leaving its nest. */
  abstract comeOut(): void;
}

export const HUNTERS: Calamity[] = [];
export function stepHunters(dt: number): void {
  for (const m of HUNTERS) {
    bear(m);
    m.step(dt);
  }
}
