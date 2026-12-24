// Those who serve the widow: a guard, a warlock and an executioner, who walk, fight, are wounded and fall like anybody.
import { type CalamityClip, calamityClip, type ServantId } from '../data/calamity.ts';
import { HARVEST, MOONS, SERVITORS } from '../data/calamity-retinue.ts';
import type { FiendId } from '../data/calamity-wild.ts';
import { ARENA, callOff } from './arena.ts';
import { HAND, type Hand } from './hand.ts';
import { bear, partCrowd } from './host.ts';
import { LENS } from './lens.ts';
import { nestFloor } from './nest.ts';
import { alivePrey, nearestPrey, type Prey, thickOf, whereIs } from './prey.ts';
import type { Actor } from './roll.ts';
import { landServant } from './servant-acts.ts';

const STILL = ['Idle', 'Walk', 'Kneel'];
const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Out of the coffin: he stands in it until `from`, and is `far` metres before it at `to`. */
const STEPS = { from: 0.28, to: 0.95, far: 6 } as const;
const TRUNK = { tail: -0.2, head: 0.2, body: 0.9 } as const;
export class Servant implements Actor {
  readonly hand: Hand;
  key = 0;
  shown = 0;
  readonly id: ServantId;
  readonly rate = 1;
  x: number;
  z: number;
  yaw: number;
  px: number;
  pz: number;
  pyaw: number;
  clip = 'Emerge';
  t = 0;
  walked = 0;
  hp: number;
  /** When it goes back to what it came from. */
  until: number;
  /** Where it kneels until its lady has come out. */
  post: { x: number; z: number } | undefined;
  mark: Prey | undefined;
  /** Where his skill is aimed, and where he stood as it began. */
  readonly aim = { x: 0, z: 0 };
  private readonly left = { x: 0, z: 0 };
  private rest = 0;
  /** Seconds until his skill is ready; the first comes soon. */
  private skill: number;

  constructor(id: ServantId, x: number, z: number, yaw: number, until: number) {
    this.id = id;
    this.hand = { ...HAND, who: ARENA.next++, lens: LENS };
    this.x = this.px = x;
    this.z = this.pz = z;
    this.yaw = this.pyaw = yaw;
    this.hp = this.own.hp;
    this.until = until;
    this.skill = 0.3 + 0.5 * ['R25', 'R21', 'R22'].indexOf(id);
  }
  get who(): number {
    return this.hand.who;
  }
  get guard(): FiendId {
    return this.id;
  }
  get trunk(): Actor['trunk'] {
    return TRUNK;
  }
  private get own() {
    return SERVITORS[this.id];
  }
  /** Its life unhurt. */
  get full(): number {
    return this.own.hp;
  }
  get down(): boolean {
    return this.clip === 'Death';
  }
  /** Nobody strikes it before it has come out. */
  get buried(): boolean {
    return !!this.post || (this.clip === 'Emerge' && this.t < 0.5);
  }
  /** Nothing of it is left to be seen. */
  get gone(): boolean {
    return this.down && this.t > this.clipOf().seconds + 1.2;
  }
  /** Metres it stands above the ground, on the stairs. */
  get high(): number {
    if (this.post) return nestFloor(this.x, this.z);
    const u = this.leapt;
    return u > 0 && u < 1 ? HARVEST.high * 4 * u * (1 - u) : 0;
  }
  /** How far through the leap of the executioner's skill, 0..1. */
  private get leapt(): number {
    if (this.id !== 'R25' || this.clip !== 'Feat') return 0;
    const lands = this.clipOf().hits?.[0] ?? 1;
    return Math.min(1, Math.max(0, (this.t - HARVEST.up) / (lands - HARVEST.up)));
  }
  clipOf(clip = this.clip): CalamityClip {
    return calamityClip(this.id, clip);
  }
  private begin(clip: string): void {
    if (this.clip === clip) return;
    this.clip = clip;
    this.t = 0;
  }
  take(dmg: number): void {
    if (this.down) return;
    this.hp -= dmg;
    if (this.hp <= 0) this.fall();
  }
  fall(): void {
    if (this.down) return;
    callOff(this);
    this.begin('Death');
    bear(this);
  }
  /** Its lady is here: up from the knee. */
  release(): void {
    if (!this.post) return;
    this.post = undefined;
    this.begin('Rise');
  }
  step(dt: number): void {
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    bear(this);
    const was = this.t;
    this.t += dt;
    if (this.down) return;
    if (ARENA.time > this.until) this.fall();
    else if (this.post) this.kneel(this.post, dt);
    else if (STILL.includes(this.clip)) this.think(dt);
    else this.act(was, dt);
    partCrowd(this);
  }
  private kneel(post: { x: number; z: number }, dt: number): void {
    if (Math.hypot(post.x - this.x, post.z - this.z) > 0.3) this.go(post.x, post.z, dt);
    else this.begin('Kneel');
  }
  private act(was: number, dt: number): void {
    const { seconds, hits = [] } = this.clipOf();
    if (this.clip === 'Emerge') this.stepOut(was);
    else if (this.clip === 'Feat') this.rush(dt, hits);
    for (const [k, h] of hits.entries()) if (was < h && this.t >= h) landServant(this, k);
    if (this.t >= seconds) this.begin('Idle');
  }
  private ahead(by: number): void {
    this.x += Math.sin(this.yaw) * by;
    this.z += Math.cos(this.yaw) * by;
  }
  private stepOut(was: number): void {
    const at = (t: number) => STEPS.far * Math.min(1, Math.max(0, (t - STEPS.from) / (STEPS.to - STEPS.from)));
    this.ahead(at(this.t) - at(was));
  }
  /** The guard is carried on before each of his cuts, the executioner through the air to the thick of them. */
  private rush(dt: number, hits: readonly number[]): void {
    if (this.id === 'R21' && hits.some((h) => this.t > h - 0.12 && this.t <= h)) this.ahead((MOONS.rush / 0.12) * dt);
    const u = this.leapt;
    if (u <= 0) return;
    this.x = this.left.x + (this.aim.x - this.left.x) * u;
    this.z = this.left.z + (this.aim.z - this.left.z) * u;
  }
  private face(x: number, z: number, dt: number): number {
    const off = wrapAngle(Math.atan2(x - this.x, z - this.z) - this.yaw);
    this.yaw += Math.sign(off) * Math.min(Math.abs(off), 4 * dt);
    return Math.abs(off);
  }
  private go(x: number, z: number, dt: number): void {
    const by = this.own.speed * dt * Math.max(0, Math.cos(this.face(x, z, dt)));
    this.x += Math.sin(this.yaw) * by;
    this.z += Math.cos(this.yaw) * by;
    this.walked += by;
    this.begin('Walk');
  }
  /** Whom he is at already while in reach: with a ring of them about him the nearest changes too fast to face. */
  private kept(): Prey | undefined {
    const { mark, own } = this;
    if (!mark || !alivePrey(mark)) return undefined;
    const at = { ...mark, ...whereIs(mark) };
    return Math.hypot(at.x - this.x, at.z - this.z) - at.r < own.reach ? at : undefined;
  }
  private think(dt: number): void {
    this.rest -= dt;
    this.skill -= dt;
    this.mark = this.kept() ?? nearestPrey(this.x, this.z, 40 / LENS.k);
    const { mark, own } = this;
    if (!mark) {
      this.begin('Idle');
      return;
    }
    const far = Math.hypot(mark.x - this.x, mark.z - this.z) - mark.r;
    const ready = this.skill <= 0 && far < own.from;
    if (!ready && far > own.reach * 0.8) this.go(mark.x, mark.z, dt);
    else if (this.face(mark.x, mark.z, dt) < 0.15 && (ready || this.rest <= 0)) {
      this.rest = own.wait;
      if (ready) this.perform(mark);
      else this.begin('Strike');
    } else this.begin('Idle');
  }
  private perform(mark: Prey): void {
    this.skill = this.own.skill;
    Object.assign(this.left, { x: this.x, z: this.z });
    Object.assign(this.aim, thickOf(mark));
    this.begin('Feat');
  }
}
