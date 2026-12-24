// One of the arcane court in the fight: the clocks of its moves, whom it goes for, its wounds and its shield. What its
// moves do is in the files of acts. Plain data, so that it can be saved.
import { KIN, MAGE_MOVES, type MageId, type MageMove, mageClip, moveOf } from '../data/arcane.ts';
import type { FactionId } from '../data/factions.ts';
import type { P3 } from '../sky/act-kit.ts';
import { nearest } from '../sky/blows.ts';
import type { By } from '../sky/war.ts';
import { type Foe, foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DURING, MAGE_ACTS, WANTS } from './acts.ts';
import { atEase, type Ghost, type MageDrill, thickest, wrap } from './mage-kit.ts';
import { nextId, REALM, sign, voidOf } from './realm.ts';

const TURN = 6;
const SIGHT = 34;
const LEASH = 30;
/** Seconds the fallen lie before they stand up new. */
const RISE = 4.5;
export class Mage {
  id: MageId;
  readonly f: FactionId;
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
  shield = 0;
  shieldEnds = 0;
  mark = 0;
  readonly aim = { x: 0, z: 0 };
  drill: MageDrill = 'free';
  ghost: Ghost | undefined;
  /** Number of the running cast, and seconds until each move may come again. */
  cast = 0;
  readonly waits: Record<string, number> = {};
  rest = 0;
  /** The master's: lights of the passive, the cast that lit the last one, the last pairing, and how many of her two
   *  changes are behind her. */
  lights = 0;
  lit = 0;
  last: 'conduct' | 'steam' = 'conduct';
  turned = 0;
  /** Wounds that wait until a change of form is over. */
  owed = 0;
  /** Blows stored by a wall that stopped them, and how often it cast since its last echo. */
  store = 0;
  casts = 0;
  /** Foes, or places, the running move has settled on. */
  picks: number[] = [];
  private calm = 9;
  private sore = 0;
  private steady = 0;

  constructor(id: MageId, x: number, z: number, yaw: number, f: FactionId) {
    this.id = id;
    this.f = f;
    this.home = { x, z, yaw };
    this.x = this.px = x;
    this.z = this.pz = z;
    this.yaw = this.pyaw = yaw;
    this.hp = this.whole = KIN[id].hp;
    for (const [k, m] of MAGE_MOVES[id].entries()) this.waits[m.clip] = k ? 1.5 + k * 1.7 : 0;
  }
  get kin(): (typeof KIN)[MageId] {
    return KIN[this.id];
  }
  get by(): By {
    return { f: this.f, who: this.who, key: 0, atk: this.kin.atk };
  }
  get dmg(): number {
    return this.kin.dmg * (this.ghost?.share ?? 1);
  }
  get down(): boolean {
    return this.clip === 'Death';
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
  /** Moves it at once, without a slide between. */
  place(x: number, z: number): void {
    this.x = this.px = x;
    this.z = this.pz = z;
  }
  take(dmg: number): void {
    if (this.down || dmg <= 0) return;
    const held = this.shieldEnds > REALM.time ? Math.min(this.shield, dmg) : 0;
    this.shield = this.shieldEnds > REALM.time ? this.shield - held : 0;
    this.feel(dmg - held);
  }
  protected feel(dmg: number): void {
    if (dmg <= 0) return;
    this.hp -= dmg;
    this.sore += dmg;
    this.calm = 0;
    if (this.hp <= 0) this.fall();
    else if (this.steady <= 0 && this.sore > this.whole * 0.08 && atEase(this.clip)) {
      this.sore = 0;
      this.steady = 6;
      this.begin('Hurt');
    }
  }
  protected fall(): void {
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
    const by = Math.min(Math.hypot(x - this.x, z - this.z), this.kin.speed * dt * Math.max(0.1, Math.cos(off)));
    this.x += Math.sin(this.yaw) * by;
    this.z += Math.cos(this.yaw) * by;
    if (this.clip !== 'Walk') this.begin('Walk');
  }
  stand(): void {
    if (this.clip !== 'Idle') this.begin('Idle');
  }
  gap(q: Foe): number {
    return Math.hypot(q.x - this.x, q.z - this.z) - this.kin.body - q.r;
  }
  step(dt: number): void {
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    const was = this.t;
    this.t += dt;
    this.calm += dt;
    this.rest -= dt;
    this.steady -= dt;
    for (const k of Object.keys(this.waits)) this.waits[k] -= dt;
    if (atEase(this.clip)) this.think(dt);
    else this.act(was, dt);
  }
  private act(was: number, dt: number): void {
    const { seconds, hits = [] } = mageClip(this.id, this.clip);
    if (this.down) {
      if (!this.ghost && this.t > seconds + RISE) this.renew();
      return;
    }
    this.track((hits[0] ?? 0) - this.t, dt);
    const key = `${this.id}.${this.clip}`;
    DURING[key]?.(this, was, this.t, dt);
    for (const [k, h] of hits.entries()) if (was < h && this.t >= h) MAGE_ACTS[key]?.(this, k);
    if (this.t < seconds) return;
    this.rest = this.drill === 'free' ? this.kin.rest : 0.5;
    this.over();
  }
  /** Keeps to its mark until the first blow is `left` seconds away; a great move keeps to its place. */
  private track(left: number, dt: number): void {
    const q = foe(this.mark);
    if (q && !moveOf(this.id, this.clip)?.great) {
      if (left <= 0.1) return;
      Object.assign(this.aim, { x: q.x, z: q.z });
      this.face(q.x, q.z, dt, 1.3);
    } else if (left > 0) this.face(this.aim.x, this.aim.z, dt);
  }
  /** What comes after the move that has just ended. */
  protected over(): void {
    this.begin('Idle');
  }
  protected renew(): void {
    this.hp = this.whole;
    this.sore = this.owed = this.turned = 0;
    this.place(this.home.x, this.home.z);
    this.yaw = this.pyaw = this.home.yaw;
    this.begin('Idle');
    sign('arrive', this.x, groundY(this.x, this.z), this.z, 0, this.kin.tall);
  }
  /** Starts `m` at its mark. */
  strike(m: MageMove): void {
    const q = foe(this.mark);
    if (q) Object.assign(this.aim, m.great ? thickest(this, q, m.cast + this.kin.body + 4) : { x: q.x, z: q.z });
    this.cast = nextId();
    this.begin(m.clip);
    this.waits[m.clip] = m.wait;
  }
  private think(dt: number): void {
    if (this.calm > 6 && !this.ghost) this.hp = Math.min(this.whole, this.hp + this.whole * 0.03 * dt);
    if (this.drill === 'free') this.fight(dt);
    else this.practise(dt);
  }
  /** Whom it can do something for or to with `m`: a key, or 0. Menders look for the wounded instead. */
  protected seek(m: MageMove): number {
    const q = foe(this.mark);
    if (q && this.gap(q) < m.cast) return this.mark;
    return nearest(this.by, this.x, this.z, m.cast + this.kin.body);
  }
  /** The move it would make now. */
  private choice(): MageMove | undefined {
    if (this.rest > 0) return;
    for (const m of [...MAGE_MOVES[this.id]].reverse()) if (this.waits[m.clip] <= 0 && this.wants(m)) return m;
    return;
  }
  /** Worth it now, and somebody there for it. */
  protected wants(m: MageMove): boolean {
    // an image has her ordinary blow only
    if (this.ghost && this.id === 'E05R' && m.clip !== 'Attack') return false;
    const own = WANTS[`${this.id}.${m.clip}`];
    if (own) return own(this);
    const key = this.seek(m);
    if (key) this.mark = key;
    return !!key;
  }
  private fight(dt: number): void {
    const m = this.choice();
    if (m) {
      const q = foe(this.mark);
      this.stand();
      if (q && this.face(q.x, q.z, dt) > 0.3) return;
      this.strike(m);
      return;
    }
    const key = foe(this.mark) ? this.mark : nearest(this.by, this.x, this.z, SIGHT);
    const q = foe(key);
    this.mark = key;
    const near = MAGE_MOVES[this.id][0].cast * 0.8;
    if (!q || Math.hypot(q.x - this.home.x, q.z - this.home.z) > LEASH + SIGHT) this.back(dt);
    else if (this.gap(q) > near) this.go(q.x, q.z, dt);
    else {
      this.stand();
      this.face(q.x, q.z, dt);
    }
  }
  back(dt: number): void {
    const { x, z, yaw } = this.home;
    if (Math.hypot(this.x - x, this.z - z) > 0.5) this.go(x, z, dt);
    else {
      this.stand();
      this.face(this.x + Math.sin(yaw), this.z + Math.cos(yaw), dt, 0.5);
    }
  }
  private practise(dt: number): void {
    if (this.drill === 'idle') this.back(dt);
    else if (this.drill === 'walk') this.pace(dt);
    else if (this.rest > 0) this.stand();
    else if (this.drill === 'hurt' || this.drill === 'fall') {
      this.rest = 1.2;
      if (this.drill === 'hurt') this.begin('Hurt');
      else this.fall();
    } else this.again(dt);
  }
  /** The one move of the drill, from its post. */
  private again(dt: number): void {
    const m = MAGE_MOVES[this.id][Number(this.drill.slice(4))];
    if (!m) return;
    if (!this.wants(m)) {
      this.back(dt);
      return;
    }
    const q = foe(this.mark);
    this.stand();
    if (q && this.face(q.x, q.z, dt) > 0.25) return;
    this.strike(m);
  }
  /** Round and round its post, with a stop now and then. */
  private pace(dt: number): void {
    const { x, z } = this.home;
    const at = REALM.time * 0.12;
    if (at % 1 > 0.88) this.stand();
    else {
      const turn = Math.atan2(this.x - x, this.z - z) + 0.5;
      const r = 4 + this.kin.body * 3;
      this.go(x + Math.sin(turn) * r, z + Math.cos(turn) * r, dt);
    }
  }
}
