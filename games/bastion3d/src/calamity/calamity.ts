// What all calamities do alike in the fight: how one walks, turns, takes wounds, begins and ends its moves, falls and
// is stood up again. What its moves do to their victims is each one's own.
import { BREAK, type CalamityClip, type CalamityId, calamityClip, type Nature } from '../data/calamity.ts';
import { NATURES } from '../data/calamity-natures.ts';
import { GREAT } from '../data/calamity-war.ts';
import type { FiendId } from '../data/calamity-wild.ts';
import { ARENA, callOff, type Omen } from './arena.ts';
import { mayToll, toll } from './chorus.ts';
import { practise } from './drills.ts';
import { type Duty, flinches, sips } from './duty.ts';
import { HAND, type Hand } from './hand.ts';
import { LENS, type Lens } from './lens.ts';
import type { Nest } from './nest.ts';
import { alivePrey, nearestPrey, type Prey, whereIs } from './prey.ts';
import { reaching, reachThrough } from './reach.ts';
import type { Actor } from './roll.ts';
import { hideOf, wage } from './war-mind.ts';

/** What the lab may ask of any of them, beside a move by its name. */
export type Bearing =
  'free' | 'war' | 'idle' | 'alert' | 'walk' | 'turn' | 'hurt' | 'broken' | 'death' | 'birth' | 'awaken';
const STILL = ['Idle', 'Alert', 'Walk', 'Brood'];
const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Seconds it lies dead before the lab stands it up again. */
const RISE = 5;
const NOBODY: readonly Actor[] = [];

/** All fields are plain data: a save keeps them as they are and gives them their class back (state.ts). */
export abstract class Calamity implements Actor {
  /** The form it has now. */
  form: CalamityId;
  readonly hand: Hand;
  key = 0;
  shown = 0;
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
  /** Everything it has suffered, whatever it has drunk since. */
  wounds = 0;
  mark: Prey | undefined;
  /** Where the running move is aimed. */
  readonly aim = { x: 0, z: 0 };
  drill = 'free';
  /** On a map: what it is there for. */
  duty: Duty | undefined;
  /** The nest it is still in. */
  den: Nest | undefined;
  /** Everything of its own still going on in the world; it is cut when it is broken off. */
  pending: Omen[] = [];
  /** Metres walked, for the gait. */
  walked = 0;
  readonly ready = new Map<string, number>();
  rest = 0;
  /** How much further than its size says the move it now plans or lands goes (reach.ts). */
  reach = 1;
  protected sore = 0;
  /** Seconds since it struck or was struck. */
  calm = 9;

  /** Fights for the hand and through the lens that are there as it is made. */
  constructor(form: CalamityId, x: number, z: number, yaw: number) {
    this.form = form;
    this.hand = { ...HAND, who: ARENA.next++, lens: LENS };
    this.hp = this.full;
    this.x = this.px = x;
    this.z = this.pz = z;
    this.yaw = this.pyaw = yaw;
    this.home = { x, z, yaw };
  }
  get who(): number {
    return this.hand.who;
  }
  get nature(): Nature {
    return NATURES[this.form];
  }
  get full(): number {
    return this.nature.hp * (this.duty?.vigor ?? 1);
  }
  get guard(): FiendId {
    return this.form;
  }
  get trunk(): Nature['trunk'] {
    return this.nature.trunk;
  }
  /** Those who serve it. */
  get train(): readonly Actor[] {
    return NOBODY;
  }
  /** It does as it pleases, on show or on a map. */
  get fights(): boolean {
    return this.drill === 'free' || this.drill === 'war';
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
    return calamityClip(this.form, clip);
  }
  waits(move: string): number {
    if (this.duty && GREAT.has(move) && (this.reach > 1 || !mayToll(this))) return 1;
    return Math.max(0, (this.ready.get(move) ?? 0) - ARENA.time);
  }
  within<T>(lens: Lens, run: () => T): T {
    return reachThrough(this, lens, run);
  }
  /** World point of the art's (ahead, up, right) metres. */
  spot(p: readonly number[]): [x: number, y: number, z: number] {
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const [ahead, up, right] = p.map((v) => v / this.reach);
    return [this.x + s * ahead - c * right, up, this.z + c * ahead + s * right];
  }
  begin(clip: string): void {
    Object.assign(this, { clip, t: 0, pending: [], sore: 0 });
  }
  /** o must stop with it. */
  own(o: Omen): Omen {
    this.pending.push(o);
    return o;
  }
  take(dmg: number): void {
    if (this.down || this.buried) return;
    this.hp -= dmg;
    this.wounds += dmg;
    this.sore += dmg;
    this.calm = 0;
    if (this.hp <= 0) this.fall();
    else if (this.sore > this.full * BREAK && this.nature.frail.includes(this.clip)) this.breakOff();
    else if (this.sore > this.full * 0.05 && this.still && flinches(this.duty, ARENA.time)) this.begin('Hurt');
  }
  /** What is left of a blow of `dmg` before it reaches its life. */
  hide(dmg: number): number {
    return hideOf(this, dmg);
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
    const got = Math.min(this.duty ? sips(this.duty, by, this.full, ARENA.time) : by, this.full - this.hp);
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
    else reaching(this, () => this.act(was, dt));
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
      if (!this.duty && this.t > this.clipOf('Death').seconds + RISE) this.renew();
      return;
    }
    if (this.clip === 'Birth') {
      this.drill = this.duty ? 'war' : 'free';
      this.den = undefined;
    }
    this.rest = this.fights ? this.nature.rest : 0.8;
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
    this.hp = this.full;
    this.wounds = 0;
    this.begin('Idle');
  }
  stand(clip = 'Idle'): void {
    if (this.clip !== clip) this.begin(clip);
  }
  /** Walks towards (x, z), and only as fast as it already faces it. */
  go(x: number, z: number, dt: number): void {
    const off = this.face(x, z, dt);
    const by = this.nature.speed * this.haste * (this.duty?.pace ?? 1) * dt * Math.max(0, Math.cos(off));
    this.x += Math.sin(this.yaw) * by;
    this.z += Math.cos(this.yaw) * by;
    // turning on the spot still takes steps
    this.walked += Math.max(by, Math.min(off, 1) * 1.3 * dt);
    this.stand('Walk');
  }
  start(move: string): void {
    this.calm = 0;
    this.ready.set(move, ARENA.time + this.nature.moves[move].wait);
    if (this.mark) Object.assign(this.aim, { x: this.mark.x, z: this.mark.z });
    this.begin(move);
    if (this.duty) toll(this, move);
  }
  protected think(dt: number): void {
    if (this.drill === 'war' && this.duty) {
      wage(this, this.duty, dt);
      return;
    }
    if (this.calm > 8 && this.drill === 'free') this.heal(this.full * 0.02 * dt);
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
    const move = mark && this.rest <= 0 ? this.choose(mark) : undefined;
    if (!mark) this.back(dt);
    else if (move) this.start(move);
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
  abstract choose(mark: Prey): string | undefined;
  /** What blow `k` of the clip does, and what goes on between the blows. */
  protected abstract land(k: number): void;
  protected abstract during(was: number, dt: number): void;
  /** One step of leaving the present nest. */
  abstract comeOut(): void;
}
