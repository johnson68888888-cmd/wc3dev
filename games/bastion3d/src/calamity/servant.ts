// Those who serve the widow: guards with a sword and a warlock, who walk, fight, are wounded and fall like anybody.
import { type CalamityClip, calamityClip, type ServantId } from '../data/calamity.ts';
import { BLOOD_GUARD, WARLOCK, WIDOW } from '../data/calamity-widow.ts';
import { ARENA, after, callOff, omen } from './arena.ts';
import { bear, partCrowd } from './husk.ts';
import { floorY, LENS } from './lens.ts';
import { nestFloor } from './nest.ts';
import { alivePrey, mangle, nearestPrey, type Prey, preyNear } from './prey.ts';
import { inStrip } from './strip.ts';

const STILL = ['Idle', 'Walk', 'Kneel'];
const wrapAngle = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Whom a ward may cover. */
interface Warded {
  hp: number;
  ward: number;
  readonly down: boolean;
}
export class Servant {
  readonly nature = { trunk: { tail: -0.2, head: 0.2, body: 0.9 } };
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
  /** Wounds it is still covered against. */
  ward = 0;
  /** When it goes back to what it came from. */
  until: number;
  /** Where it kneels until its lady has come out. */
  post: { x: number; z: number } | undefined;
  private mark: Prey | undefined;
  private rest = 0;
  private wards = 0;

  constructor(id: ServantId, x: number, z: number, yaw: number, until: number) {
    this.id = id;
    this.x = this.px = x;
    this.z = this.pz = z;
    this.yaw = this.pyaw = yaw;
    this.hp = this.own.hp;
    this.until = until;
  }
  private get own(): typeof BLOOD_GUARD | typeof WARLOCK {
    return this.id === 'R21' ? BLOOD_GUARD : WARLOCK;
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
    return !!this.post || (this.clip === 'Emerge' && this.t < 0.4);
  }
  /** Nothing of it is left to be seen. */
  get gone(): boolean {
    return this.down && this.t > this.clipOf().seconds + 1.2;
  }
  /** Metres it stands above the ground, on the stairs. */
  get high(): number {
    return this.post ? nestFloor(this.x, this.z) : 0;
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
    const held = Math.min(this.ward, dmg);
    this.ward -= held;
    this.hp -= dmg - held;
    if (this.hp <= 0) this.fall();
  }
  fall(): void {
    if (this.down) return;
    callOff(this);
    this.ward = 0;
    this.begin('Death');
    bear(this);
  }
  /** Its lady is here: up from the knee. */
  release(): void {
    if (!this.post) return;
    this.post = undefined;
    this.begin('Rise');
  }
  step(dt: number, others: readonly Warded[]): void {
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    bear(this);
    const was = this.t;
    this.t += dt;
    if (this.down) return;
    if (ARENA.time > this.until) this.fall();
    else if (this.post) this.kneel(this.post, dt);
    else if (STILL.includes(this.clip)) this.think(dt, others);
    else this.act(was, others);
    partCrowd(this);
  }
  private kneel(post: { x: number; z: number }, dt: number): void {
    if (Math.hypot(post.x - this.x, post.z - this.z) > 0.3) this.go(post.x, post.z, dt);
    else this.begin('Kneel');
  }
  private act(was: number, others: readonly Warded[]): void {
    const { seconds, hits = [] } = this.clipOf();
    if (hits.some((h) => was < h && this.t >= h)) this.land(others);
    if (this.t >= seconds) this.begin('Idle');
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
  private think(dt: number, others: readonly Warded[]): void {
    this.rest -= dt;
    this.wards -= dt;
    this.mark = nearestPrey(this.x, this.z, 40 / LENS.k);
    const { mark } = this;
    if (this.id === 'R22' && this.wards <= 0 && mark && weakest(others)) {
      this.wards = WARLOCK.wards;
      this.begin('Ward');
      return;
    }
    if (!mark) this.begin('Idle');
    else if (Math.hypot(mark.x - this.x, mark.z - this.z) - mark.r > this.own.reach * 0.8) this.go(mark.x, mark.z, dt);
    else if (this.face(mark.x, mark.z, dt) < 0.15 && this.rest <= 0) {
      this.rest = this.own.wait;
      this.begin('Strike');
    } else this.begin('Idle');
  }
  private land(others: readonly Warded[]): void {
    const { x, z, yaw, mark } = this;
    if (this.clip === 'Ward') {
      const w = weakest(others);
      if (w) w.ward = WIDOW.dmg * WARLOCK.ward;
    } else if (this.id === 'R21') {
      omen('lunge', x, floorY(x, z), z, yaw, BLOOD_GUARD.reach);
      for (const p of preyNear(x, z, BLOOD_GUARD.reach + 1))
        if (inStrip(p, x, z, yaw, 0, BLOOD_GUARD.reach, BLOOD_GUARD.half)) mangle(p, WIDOW.dmg * BLOOD_GUARD.share);
    } else if (mark && alivePrey(mark)) {
      omen('bolt', x + Math.sin(yaw) * 2, floorY(x, z) + 4.6, z + Math.cos(yaw) * 2, yaw, 0.4, [mark.x, mark.z]);
      after(this, 0.4, () => alivePrey(mark) && mangle(mark, WIDOW.dmg * WARLOCK.share));
    }
  }
}
/** The one with least life left who has no ward yet. */
function weakest(list: readonly Warded[]): Warded | undefined {
  return list.filter((s) => !s.down && s.ward <= 0).sort((a, b) => a.hp - b.hp)[0];
}
