// The body of one of the arcane court: where it stands, its wounds, its shield, how it walks and is thrown. In a match
// a zombie row or a soldier lives for it (`key`, units/lodge.ts). Plain data, so that it can be saved.
import { KIN, MAGE_MOVES, type MageId, mageClip } from '../data/arcane.ts';
import { type ArcaneGuard, guardOfMage } from '../data/arcane-wild.ts';
import type { P3 } from '../sky/act-kit.ts';
import { firmGround, stride } from '../sky/feet.ts';
import type { By } from '../sky/war.ts';
import { type Foe, foe } from '../units/foes.ts';
import { relocate } from '../units/relocate.ts';
import { groundY } from '../world/heights.ts';
import { atEase, type Ghost, wrap } from './mage-kit.ts';
import { nextId, REALM, voidOf } from './realm.ts';

const TURN = 6;
/** Share of its life it loses before it flinches, and seconds before it may again. */
const FLINCH = { sore: 0.08, steady: 6 } as const;

export abstract class MageBody {
  id: MageId;
  /** Its key as a foe while a soldier or a zombie row lives for it, 0 in the lab and for an image. */
  key = 0;
  f: number;
  readonly who = nextId();
  x: number;
  z: number;
  yaw: number;
  px: number;
  pz: number;
  pyaw: number;
  readonly home: { x: number; z: number; yaw: number };
  clip = 'Idle';
  t = 0;
  hp: number;
  whole: number;
  /** How many times its kind's blow it strikes: a hired one's grow with its rank. */
  might = 1;
  shield = 0;
  shieldEnds = 0;
  mark = 0;
  ghost: Ghost | undefined;
  /** Foes, or places, the running move has settled on. */
  picks: number[] = [];
  protected calm = 9;
  protected sore = 0;
  protected steady = 0;

  constructor(id: MageId, x: number, z: number, yaw: number, f: number) {
    this.id = id;
    this.f = f;
    this.home = { x, z, yaw };
    this.x = this.px = x;
    this.z = this.pz = z;
    this.yaw = this.pyaw = yaw;
    this.hp = this.whole = KIN[id].hp;
  }
  get guardId(): ArcaneGuard {
    return guardOfMage(this.id);
  }
  get kin(): (typeof KIN)[MageId] {
    return KIN[this.id];
  }
  get by(): By {
    return { f: this.f, who: this.who, key: this.key, atk: this.kin.atkType };
  }
  get dmg(): number {
    return this.kin.dmg * this.might * (this.ghost?.share ?? 1);
  }
  get blow(): number {
    return this.kin.dmg;
  }
  get arm(): number {
    return MAGE_MOVES[this.id][0].cast + this.kin.body;
  }
  get down(): boolean {
    return this.clip === 'Death';
  }
  get still(): boolean {
    return atEase(this.clip);
  }
  /** In the middle of becoming another. */
  get turning(): boolean {
    return this.clip === 'Change' || this.clip === 'Arise';
  }
  /** The point `ahead`, `up` and `right` metres from its feet. */
  spot(ahead: number, up: number, right: number): P3 {
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return [this.x + ahead * s - right * c, groundY(this.x, this.z) + up, this.z + ahead * c + right * s];
  }
  /** Where its weapon or hand is at blow `k` of the running clip. */
  tip(k: number): P3 {
    const at = mageClip(this.id, this.clip).tip?.[k];
    const { body, high } = this.kin;
    return at ? this.spot(at[0], at[1], at[2]) : this.spot(body + 0.4, high, 0.25);
  }
  begin(clip: string): void {
    this.clip = clip;
    this.t = 0;
    this.picks = [];
  }
  /** Moves it at once, without a slide between; in a match to ground where one can stand, and its body with it. */
  place(x: number, z: number): void {
    const [ax, az] = this.key ? firmGround(x, z) : [x, z];
    this.x = this.px = ax;
    this.z = this.pz = az;
    if (this.key) relocate(this.key, ax, az);
  }
  /** Moves it by (dx, dz) while a move carries it; walls stop whoever is in a match. */
  shift(dx: number, dz: number): void {
    if (this.key || this.ghost) stride(this, dx, dz);
    else {
      this.x += dx;
      this.z += dz;
    }
  }
  take(dmg: number): void {
    if (!this.down && dmg > 0) this.feel(this.guard(dmg));
  }
  /** What a wound of `dmg` leaves for its life. */
  guard(dmg: number): number {
    if (this.down) return 0;
    const held = this.shieldEnds > REALM.time ? Math.min(this.shield, dmg) : 0;
    this.shield = this.shieldEnds > REALM.time ? this.shield - held : 0;
    return dmg - held;
  }
  /** The wound itself, once it is through; whoever lives for it decides whether it falls. */
  feel(dmg: number): void {
    if (dmg <= 0 || this.down) return;
    this.hp -= dmg;
    this.sore += dmg;
    this.calm = 0;
    if (this.hp <= 0) {
      if (!this.key) this.fall();
    } else if (this.steady <= 0 && this.sore > this.whole * FLINCH.sore && this.still) {
      this.sore = 0;
      this.steady = FLINCH.steady;
      this.begin('Hurt');
    }
  }
  fall(): void {
    this.hp = 0;
    voidOf(this.who);
    this.begin('Death');
  }
  heal(by: number): number {
    if (this.down) return 0;
    const got = Math.min(by, this.whole - this.hp);
    this.hp += got;
    REALM.healed += got;
    return got;
  }
  face(x: number, z: number, dt: number, quick = 1): number {
    const off = wrap(Math.atan2(x - this.x, z - this.z) - this.yaw);
    this.yaw += Math.sign(off) * Math.min(Math.abs(off), TURN * quick * dt * Math.min(1, 0.3 + Math.abs(off) * 2));
    return Math.abs(off);
  }
  go(x: number, z: number, dt: number): void {
    const off = this.face(x, z, dt);
    const by = Math.min(Math.hypot(x - this.x, z - this.z), this.kin.spd * dt * Math.max(0.1, Math.cos(off)));
    this.shift(Math.sin(this.yaw) * by, Math.cos(this.yaw) * by);
    if (this.clip !== 'Walk') this.begin('Walk');
  }
  /** Its host walks: the legs follow. */
  protected tread(dt: number): void {
    const walks = Math.hypot(this.x - this.px, this.z - this.pz) > 0.35 * dt;
    if (walks !== (this.clip === 'Walk')) this.begin(walks ? 'Walk' : 'Idle');
  }
  stand(): void {
    if (this.clip !== 'Idle') this.begin('Idle');
  }
  gap(q: Foe): number {
    return Math.hypot(q.x - this.x, q.z - this.z) - this.kin.body - q.r;
  }
  protected markFoe(): Foe | undefined {
    return foe(this.mark);
  }
}
