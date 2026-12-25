// The body of a machine in the fight: the clocks of its moves, the blows that fall due in them, its wounds, and the foe
// a host brings it to. Whom it goes for by itself: fighter.ts. Every field is plain data, so that state.ts can save it.
import { DASH, UNIT, type UnitId, unitClip } from '../data/sky-units.ts';
import { HUMAN } from '../sim/faction.ts';
import { type Foe, foe } from '../units/foes.ts';
import { nearest } from './blows.ts';
import type { SkyDrill } from './drills.ts';
import { ACTS } from './fighter-acts.ts';
import { Posture } from './posture.ts';
import { type Mate, mateAt } from './roster.ts';
import { type By, WAR } from './war.ts';

const TURN = 7;
/** Seconds the fallen lie before they stand up new. */
const RISE = 5;
/** Seconds before it may flinch again: a crowd cannot keep it from its blows. */
const COMPOSED = 5;
/** Those who strike left and right in turn. */
const TWO_HANDED: readonly UnitId[] = ['U01', 'U06', 'U07', 'J2', 'J3'];

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const isStill = (clip: string): boolean => clip === 'Idle' || clip === 'Walk';

export abstract class Striker extends Posture {
  /** Its faction and its number in the roster. */
  f: number;
  readonly who: number;
  clip = 'Idle';
  /** Seconds into the clip, and a step ago: a blow falls due between the two. */
  t = 0;
  private was = 0;
  hp: number;
  /** Its life when whole, and how many times its kind's blow it strikes: a hired one's grow with its rank. */
  whole: number;
  might = 1;
  mark = 0;
  /** Where the running move is aimed. */
  readonly aim = { x: 0, z: 0 };
  drill: SkyDrill = 'free';
  /** Whom it is mending; it turns to that one instead of its mark. */
  friend: Mate | undefined;
  /** Foes a running skill has set its seal on. */
  seals: number[] = [];
  protected rest = 0;
  protected wait: number;
  private left = false;
  protected sore = 0;
  protected calm = 9;
  private steady = 0;
  /** Distance the running dash still has to go, by the dash's number. */
  private leg = -1;
  protected pace = 0;

  constructor(id: UnitId, x: number, z: number, yaw: number, f: number = HUMAN) {
    super(id, x, z, yaw);
    this.f = f;
    this.who = WAR.serial++;
    this.hp = this.whole = UNIT[id].hp;
    this.wait = 2 + (this.who % 5) * 0.7;
  }
  /** What its blows answer to. */
  get by(): By {
    return { f: this.f, who: this.who, key: this.key, atk: this.def.atkType };
  }
  /** One ordinary blow; every skill counts in these. */
  get dmg(): number {
    return this.def.dmg * this.might;
  }
  get down(): boolean {
    return this.clip === 'Death';
  }
  get guardId(): UnitId {
    return this.id;
  }
  get still(): boolean {
    return isStill(this.clip);
  }
  get restless(): boolean {
    return !!this.mark;
  }
  get arm(): number {
    return Math.max(this.def.cast, this.def.reach) + this.def.body;
  }
  get blow(): number {
    return this.def.dmg;
  }
  /** Only a lord sleeps for good, or is out of reach while he changes. */
  get sealed(): boolean {
    return false;
  }
  asleep = false;
  rouse(): void {
    this.asleep = false;
  }
  begin(clip: string): void {
    this.clip = clip;
    this.t = 0;
    this.leg = -1;
    this.seals = [];
  }
  /** What its foes do to it. */
  take(dmg: number): void {
    this.feel(this.guard(dmg));
    if (this.hp <= 0 && !this.down) this.begin('Death');
  }
  /** What a wound of `dmg` leaves for its life. */
  guard(dmg: number): number {
    return this.down ? 0 : dmg;
  }
  /** The wound itself, once it is through. */
  feel(dmg: number): void {
    if (this.down || dmg <= 0) return;
    this.hp -= dmg;
    this.sore += dmg;
    this.calm = 0;
    if (this.hp <= 0 || this.steady > 0 || this.sore <= this.whole * 0.05 || !isStill(this.clip)) return;
    this.sore = 0;
    this.steady = COMPOSED;
    this.begin('Hurt');
  }
  heal(by: number): number {
    if (this.down) return 0;
    const got = Math.min(by, this.whole - this.hp);
    this.hp += got;
    return got;
  }
  protected face(x: number, z: number, dt: number, quick = 1): number {
    const off = wrap(Math.atan2(x - this.x, z - this.z) - this.yaw);
    this.yaw += Math.sign(off) * Math.min(Math.abs(off), TURN * quick * dt * Math.min(1, 0.3 + Math.abs(off) * 2));
    return Math.abs(off);
  }
  go(x: number, z: number, dt: number): void {
    const off = this.face(x, z, dt);
    const d = Math.hypot(x - this.x, z - this.z);
    // it leans into the first step and never slides sideways
    this.pace = Math.min(this.def.spd, this.pace + this.def.spd * 2.5 * dt);
    // it slows for a turn, so that it cannot circle its mark for ever
    const by = Math.min(d, this.pace * dt * Math.max(0.12, Math.cos(off)));
    this.x += Math.sin(this.yaw) * by;
    this.z += Math.cos(this.yaw) * by;
    if (this.clip !== 'Walk') this.begin('Walk');
  }
  protected stand(): void {
    this.pace = 0;
    if (this.clip !== 'Idle') this.begin('Idle');
  }
  /** Metres of ground between its body and the mark's. */
  protected gap(q: Foe): number {
    return Math.hypot(q.x - this.x, q.z - this.z) - this.def.body - q.r;
  }
  step(dt: number): void {
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    this.live(dt);
  }
  /** One step of its clocks and of the move it is in. */
  live(dt: number): void {
    this.was = this.t;
    this.t += dt;
    this.calm += dt;
    this.steady -= dt;
    this.rest -= dt;
    this.wait -= dt;
    if (isStill(this.clip)) this.think(dt);
    else this.act(dt);
  }
  /** Runs the move it is in the middle of. */
  protected act(dt: number): void {
    const { seconds, hits = [], at = [] } = unitClip(this.id, this.clip);
    const { was } = this;
    if (this.down) {
      if (!this.key && this.t > seconds + RISE) this.renew();
      return;
    }
    const mate = this.friend && mateAt(this.friend);
    const q = foe(this.mark);
    // it follows its mark until just before the blow
    if (mate) this.face(mate.x, mate.z, dt);
    else if (q && this.t < (hits[0] ?? 0) - 0.1) {
      this.aim.x = q.x;
      this.aim.z = q.z;
      this.face(q.x, q.z, dt, 1.2);
    }
    this.dash(dt, was);
    ACTS[this.id].during?.(this, was, this.t);
    for (const [k, h] of hits.entries()) if (was < h && this.t >= h) ACTS[this.id].hit(this, this.clip, k, at[k]);
    if (this.t < seconds) return;
    this.rest = this.drill === 'free' ? this.def.rest : 0.45;
    this.over();
  }
  /** The fallen stand up new; a body of the game's own stays down. */
  protected abstract renew(): void;
  /** What it does while no move holds it. */
  protected abstract think(dt: number): void;
  /** What comes after the move that has just ended. */
  protected over(): void {
    this.begin('Idle');
  }
  protected dash(dt: number, was: number): void {
    const legs = DASH[this.id]?.[this.clip] ?? [];
    for (const [k, [from, to, way]] of legs.entries()) {
      if (this.t < from || was >= to) continue;
      if (this.leg !== k) this.setOut(k, way);
      const step = Math.min(dt, to - was) / (to - from);
      const by = this.pace * step;
      this.shift(Math.sin(this.yaw) * by, Math.cos(this.yaw) * by);
    }
  }
  protected setOut(k: number, way: number | 'mark'): void {
    if (k > 0) this.next();
    this.leg = k;
    if (way !== 'mark') {
      this.pace = way;
      return;
    }
    const { body, reach } = this.def;
    this.pace = Math.max(0, Math.hypot(this.aim.x - this.x, this.aim.z - this.z) - body - reach * 0.55);
    this.yaw = Math.atan2(this.aim.x - this.x, this.aim.z - this.z);
  }
  /** The next of several leaps goes for somebody it has not sealed yet. */
  protected next(): void {
    const key = nearest(this.by, this.x, this.z, 11, 0, new Set(this.seals)) || this.mark;
    const q = foe(key);
    if (!q) return;
    this.mark = key;
    this.aim.x = q.x;
    this.aim.z = q.z;
  }
  /** Its host walks: the legs follow. */
  protected tread(dt: number): void {
    const walks = Math.hypot(this.x - this.px, this.z - this.pz) > 0.35 * dt;
    if (walks !== (this.clip === 'Walk')) this.begin(walks ? 'Walk' : 'Idle');
  }
  /** Its host has brought it before foe `key`: true while it sees to that one, false to walk on. */
  meet(key: number, dt: number): boolean {
    if (!isStill(this.clip)) return true;
    const q = foe(key);
    if (!q) return false;
    const gap = this.gap(q);
    const clip = this.wait <= 0 && gap < this.def.cast ? 'Skill' : this.rest <= 0 ? this.pick(gap) : '';
    if (!clip && gap > this.def.reach * 0.8) return false;
    if (this.face(q.x, q.z, dt) > 0.35 || !clip) return true;
    this.mark = key;
    this.friend = undefined;
    this.strike(clip);
    return true;
  }
  /** Its own idea beside the fight: a friend in reach is mended. */
  tend(): boolean {
    if (!isStill(this.clip) || this.rest > 0 || ACTS[this.id].mind?.(this) !== 'blow') return false;
    this.strike(this.wait <= 0 ? 'Skill' : 'Attack');
    return true;
  }
  /** Nothing of the last fight is left. */
  calmDown(): void {
    this.sore = this.mark = this.rest = 0;
    this.friend = undefined;
    this.wait = 2;
    if (!isStill(this.clip)) this.begin('Idle');
  }
  /** The next great move has to wait. */
  protected settle(): void {
    this.wait = this.def.wait;
  }
  protected strike(clip: string): void {
    const q = foe(this.mark);
    if (q) Object.assign(this.aim, { x: q.x, z: q.z });
    this.begin(clip);
    if (clip === 'Skill') this.settle();
  }
  /** The blow for a mark `gap` metres away, or none. */
  protected pick(gap: number): string {
    const far = ACTS[this.id].far;
    if (far && gap > far.from && gap < far.to) return far.clip;
    if (gap > this.def.reach) return '';
    if (!TWO_HANDED.includes(this.id)) return 'Attack';
    this.left = !this.left;
    return this.left ? 'AttackL' : 'Attack';
  }
}
