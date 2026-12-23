// One machine of the forge in the fight: it picks a foe, closes in, strikes when its clip says so, is hurt and falls.
// Every field is plain data, so that state.ts can save it and set it up again.
import { DASH, UNIT, type UnitId, unitClip } from '../data/sky-units.ts';
import { HUMAN } from '../sim/faction.ts';
import { type Foe, foe } from '../units/foes.ts';
import { nearest } from './blows.ts';
import { DRILLS, type SkyDrill } from './drills.ts';
import { ACTS } from './fighter-acts.ts';
import { Posture } from './posture.ts';
import { type Mate, mateAt } from './roster.ts';
import { type By, note, WAR } from './war.ts';

const TURN = 7;
const SIGHT = 26;
const LEASH = 24;
/** Seconds the fallen lie before they stand up new. */
const RISE = 5;
/** Those who strike left and right in turn. */
const TWO_HANDED: readonly UnitId[] = ['U01', 'U06', 'U07', 'J2', 'J3'];

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
export const isStill = (clip: string): boolean => clip === 'Idle' || clip === 'Walk';

export class Fighter extends Posture {
  /** Its faction, its number in the roster, and its key as a foe while a soldier or a zombie row lives for it. */
  readonly f: number;
  readonly who: number;
  key = 0;
  clip = 'Idle';
  /** Seconds into the clip, and a step ago: a blow falls due between the two. */
  t = 0;
  private was = 0;
  hp: number;
  mark = 0;
  /** Where the running move is aimed. */
  readonly aim = { x: 0, z: 0 };
  drill: SkyDrill = 'free';
  /** Whom it is mending; it turns to that one instead of its mark. */
  friend: Mate | undefined;
  /** Foes a running skill has set its seal on. */
  seals: number[] = [];
  private rest = 0;
  private wait: number;
  private left = false;
  private sore = 0;
  private calm = 9;
  private round = 0;
  /** Distance the running dash still has to go, by the dash's number. */
  private leg = -1;
  private pace = 0;

  constructor(id: UnitId, x: number, z: number, yaw: number, f: number = HUMAN) {
    super(id, x, z, yaw);
    this.f = f;
    this.who = WAR.serial++;
    this.hp = UNIT[id].hp;
    this.wait = 2 + (this.who % 5) * 0.7;
  }
  /** What its blows answer to. */
  get by(): By {
    return { f: this.f, who: this.who, key: this.key };
  }
  /** One ordinary blow; every skill counts in these. */
  get dmg(): number {
    return this.def.dmg;
  }
  get down(): boolean {
    return this.clip === 'Death';
  }
  begin(clip: string): void {
    this.clip = clip;
    this.t = 0;
    this.leg = -1;
    this.seals = [];
  }
  /** What its foes do to it. */
  take(dmg: number): void {
    if (this.down) return;
    this.hp -= dmg;
    this.sore += dmg;
    this.calm = 0;
    if (this.hp <= 0) this.begin('Death');
    else if (this.sore > this.def.hp * 0.05 && isStill(this.clip)) {
      this.sore = 0;
      this.begin('Hurt');
    }
  }
  heal(by: number): number {
    if (this.down) return 0;
    const got = Math.min(by, this.def.hp - this.hp);
    this.hp += got;
    return got;
  }
  private face(x: number, z: number, dt: number, quick = 1): number {
    const off = wrap(Math.atan2(x - this.x, z - this.z) - this.yaw);
    this.yaw += Math.sign(off) * Math.min(Math.abs(off), TURN * quick * dt * Math.min(1, 0.3 + Math.abs(off) * 2));
    return Math.abs(off);
  }
  go(x: number, z: number, dt: number): void {
    const off = this.face(x, z, dt);
    const d = Math.hypot(x - this.x, z - this.z);
    // it leans into the first step and never slides sideways
    this.pace = Math.min(this.def.speed, this.pace + this.def.speed * 2.5 * dt);
    // it slows for a turn, so that it cannot circle its mark for ever
    const by = Math.min(d, this.pace * dt * Math.max(0.12, Math.cos(off)));
    this.x += Math.sin(this.yaw) * by;
    this.z += Math.cos(this.yaw) * by;
    if (this.clip !== 'Walk') this.begin('Walk');
  }
  private stand(): void {
    this.pace = 0;
    if (this.clip !== 'Idle') this.begin('Idle');
  }
  /** Metres of ground between its body and the mark's. */
  protected gap(q: Foe): number {
    return Math.hypot(q.x - this.x, q.z - this.z) - this.def.body - q.r;
  }
  step(dt: number): void {
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    this.was = this.t;
    this.t += dt;
    this.calm += dt;
    this.rest -= dt;
    this.wait -= dt;
    if (isStill(this.clip)) this.think(dt);
    else this.act(dt);
  }
  /** Runs the move it is in the middle of. */
  private act(dt: number): void {
    const { seconds, hits = [], at = [] } = unitClip(this.id, this.clip);
    const { was } = this;
    if (this.down) {
      if (this.t > seconds + RISE) this.renew();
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
  /** What comes after the move that has just ended. */
  protected over(): void {
    this.begin('Idle');
  }
  private dash(dt: number, was: number): void {
    const legs = DASH[this.id]?.[this.clip] ?? [];
    for (const [k, [from, to, way]] of legs.entries()) {
      if (this.t < from || was >= to) continue;
      if (this.leg !== k) this.setOut(k, way);
      const step = Math.min(dt, to - was) / (to - from);
      const by = this.pace * step;
      this.x += Math.sin(this.yaw) * by;
      this.z += Math.cos(this.yaw) * by;
    }
  }
  private setOut(k: number, way: number | 'mark'): void {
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
  private next(): void {
    const key = nearest(this.by, this.x, this.z, 11, 0, new Set(this.seals)) || this.mark;
    const q = foe(key);
    if (!q) return;
    this.mark = key;
    this.aim.x = q.x;
    this.aim.z = q.z;
  }
  protected renew(): void {
    this.hp = this.def.hp;
    this.sore = 0;
    [this.x, this.z, this.yaw] = [this.home.x, this.home.z, this.home.yaw];
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    this.begin('Idle');
    note('mend', this.x, 0, this.z, 0, this.def.body * 1.6);
  }
  protected think(dt: number): void {
    if (this.calm > 6) this.heal(this.def.hp * 0.04 * dt);
    const drill = DRILLS[this.drill];
    if (drill) drill(this, dt);
    else this.fight(dt);
  }
  /** What it would rather do than fight; false when there is nothing. */
  private help(dt: number): boolean {
    const own = ACTS[this.id].mind?.(this);
    if (!own) return false;
    if (own !== 'blow') {
      this.go(own[0], own[1], dt);
      return true;
    }
    this.stand();
    const { x, z } = (this.friend && mateAt(this.friend)) ?? this;
    if (this.face(x, z, dt) < 0.3 && this.rest <= 0) this.strike(this.wait <= 0 ? 'Skill' : 'Attack');
    return true;
  }
  /** Goes for the nearest foe it can see from its post. */
  private fight(dt: number): void {
    if (this.help(dt)) return;
    let q = foe(this.mark);
    if (!q || this.gap(q) > this.def.reach) {
      this.mark = nearest(this.by, this.x, this.z, SIGHT);
      q = foe(this.mark);
    }
    const { home } = this;
    if (!q || Math.hypot(q.x - home.x, q.z - home.z) > LEASH) this.back(dt);
    else this.engage(q, dt);
  }
  /** Home, and there facing as posted. */
  back(dt: number): void {
    const { x, z, yaw } = this.home;
    if (Math.hypot(this.x - x, this.z - z) > 0.6) this.go(x, z, dt);
    else {
      this.stand();
      this.face(this.x + Math.sin(yaw), this.z + Math.cos(yaw), dt, 0.4);
    }
  }
  private engage(q: Foe, dt: number): void {
    const gap = this.gap(q);
    const skill = this.wait <= 0 && gap < this.def.cast;
    const blow = this.rest <= 0 ? this.blow(gap) : '';
    if (!skill && !blow) {
      if (gap > this.def.reach * 0.8) this.go(q.x, q.z, dt);
      else {
        this.stand();
        this.face(q.x, q.z, dt);
      }
      return;
    }
    if (this.face(q.x, q.z, dt) > 0.35) return;
    this.strike(skill ? 'Skill' : blow);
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
  private blow(gap: number): string {
    const far = ACTS[this.id].far;
    if (far && gap > far.from && gap < far.to) return far.clip;
    if (gap > this.def.reach) return '';
    if (!TWO_HANDED.includes(this.id)) return 'Attack';
    this.left = !this.left;
    return this.left ? 'AttackL' : 'Attack';
  }
  /** How close a drill brings it to its mark before a skill (m). */
  protected get near(): number {
    return Math.min(this.def.cast, 9);
  }
  /** A drill's blow: from its post, at whoever stands nearest; a machine with a long arm shows both of its blows. */
  practise(clip: 'blow' | 'skill', dt: number): void {
    if (clip === 'blow' && this.help(dt)) return;
    this.mark = nearest(this.by, this.x, this.z, 40);
    const q = foe(this.mark);
    const lost = Math.hypot(this.x - this.home.x, this.z - this.home.z) > 26;
    if (!q || lost) {
      this.back(dt);
      return;
    }
    const far = ACTS[this.id].far;
    const gap = this.gap(q);
    const long = !!far && clip === 'blow' && this.round % 2 === 1 && gap > far.from && gap < far.to;
    const near = clip === 'skill' ? this.near : this.def.reach * 0.8;
    if (!long && gap > near) {
      this.go(q.x, q.z, dt);
      return;
    }
    this.stand();
    if (this.rest > 0 || this.face(q.x, q.z, dt) > 0.3) return;
    this.round++;
    const blow = long ? far.clip : this.blow(0);
    this.strike(clip === 'skill' ? 'Skill' : blow);
  }
}
