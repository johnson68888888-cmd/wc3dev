// One of the arcane court in the fight: the clocks of its moves and which it makes next. What its moves do is in the
// files of acts; whom it goes for by itself, as an image or in the lab, is in mage-drill.ts.
import { MAGE_MOVES, type MageId, type MageMove, mageClip, moveOf } from '../data/arcane.ts';
import { nearest } from '../sky/blows.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DURING, MAGE_ACTS, WANTS } from './acts.ts';
import { MageBody } from './mage-body.ts';
import { fend } from './mage-drill.ts';
import { type MageDrill, thickest } from './mage-kit.ts';
import { nextId, sign } from './realm.ts';

/** Seconds the fallen lie before they stand up new, in the lab. */
const RISE = 4.5;
export class Mage extends MageBody {
  readonly aim = { x: 0, z: 0 };
  drill: MageDrill = 'free';
  /** Number of the running cast, and seconds until each move may come again. */
  cast = 0;
  readonly waits: Record<string, number> = {};
  rest = 0;
  /** The master's: lights of the passive, the cast that lit the last one, the last pairing, how many of her two
   *  changes are behind her, and how many cards she has dealt. */
  lights = 0;
  lit = 0;
  last: 'conduct' | 'steam' = 'conduct';
  turned = 0;
  dealt = 0;
  /** Wounds that wait until a change of form is over. */
  owed = 0;
  /** Blows stored by a wall that stopped them, and how often it cast since its last echo. */
  store = 0;
  casts = 0;
  /** A guard of a hall that nobody has woken. */
  asleep = false;

  constructor(id: MageId, x: number, z: number, yaw: number, f: number) {
    super(id, x, z, yaw, f);
    this.windUp();
  }
  /** The greater a move, the later it comes for the first time. */
  private windUp(): void {
    for (const [k, m] of MAGE_MOVES[this.id].entries()) this.waits[m.clip] = k ? 1.5 + k * 1.7 : 0;
  }
  /** Nothing but death stops a great move or a change of form. */
  get sealed(): boolean {
    return this.turning || !!moveOf(this.id, this.clip)?.great;
  }
  get restless(): boolean {
    return !this.asleep;
  }
  rouse(): void {
    this.asleep = false;
  }
  /** Home and asleep: nothing of the last fight is left. */
  calmDown(): void {
    this.asleep = true;
    this.sore = this.mark = this.rest = this.shield = this.store = this.lights = 0;
    this.windUp();
    if (!this.still) this.begin('Idle');
  }
  step(dt: number): void {
    [this.px, this.pz, this.pyaw] = [this.x, this.z, this.yaw];
    this.live(dt);
  }
  /** One step of its clocks and of the move it is in. */
  live(dt: number): void {
    const was = this.t;
    this.t += dt;
    this.calm += dt;
    this.rest -= dt;
    this.steady -= dt;
    for (const k of Object.keys(this.waits)) this.waits[k] -= dt;
    if (!this.still) this.act(was, dt);
    else if (this.key) this.tread(dt);
    else {
      if (this.calm > 6 && !this.ghost) this.hp = Math.min(this.whole, this.hp + this.whole * 0.03 * dt);
      fend(this, dt);
    }
  }
  private act(was: number, dt: number): void {
    const { seconds, hits = [] } = mageClip(this.id, this.clip);
    if (this.down) {
      if (!this.ghost && !this.key && this.t > seconds + RISE) this.renew();
      return;
    }
    this.track((hits[0] ?? 0) - this.t, dt);
    const name = `${this.id}.${this.clip}`;
    DURING[name]?.(this, was, this.t, dt);
    for (const [k, h] of hits.entries()) if (was < h && this.t >= h) MAGE_ACTS[name]?.(this, k);
    if (this.t < seconds) return;
    this.rest = this.drill === 'free' ? this.kin.rest : 0.5;
    this.over();
  }
  /** Keeps to its mark until the first blow is `left` seconds away; a great move keeps to its place. */
  private track(left: number, dt: number): void {
    const q = this.markFoe();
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
    const q = this.markFoe();
    if (q) Object.assign(this.aim, m.great ? thickest(this, q, m.cast + this.kin.body + 4) : { x: q.x, z: q.z });
    this.cast = nextId();
    this.begin(m.clip);
    this.waits[m.clip] = m.wait;
  }
  /** Whom it can do something for or to with `m`: a key, or 0. Menders look for the wounded instead. */
  private seek(m: MageMove): number {
    const q = this.markFoe();
    if (q && this.gap(q) < m.cast) return this.mark;
    return nearest(this.by, this.x, this.z, m.cast + this.kin.body);
  }
  /** The move it would make now, the greatest first. */
  choice(): MageMove | undefined {
    if (this.rest > 0) return;
    for (const m of [...MAGE_MOVES[this.id]].reverse()) if (this.waits[m.clip] <= 0 && this.wants(m)) return m;
    return;
  }
  /** Worth it now, and somebody there for it. */
  wants(m: MageMove): boolean {
    // an image has her ordinary blow only
    if (this.ghost && this.id === 'E05R' && m.clip !== 'Attack') return false;
    const own = WANTS[`${this.id}.${m.clip}`];
    if (own) return own(this);
    const key = this.seek(m);
    if (key) this.mark = key;
    return !!key;
  }
  /** How near it goes to its mark, m between the bodies. */
  get near(): number {
    return MAGE_MOVES[this.id][0].cast * 0.8;
  }
  /** Its host has brought it before foe `key`: true while it sees to that one, false to walk on. */
  meet(key: number, dt: number): boolean {
    if (!this.still) return true;
    const q = foe(key);
    if (!q) return false;
    this.mark = key;
    const m = this.choice();
    const at = this.markFoe() ?? q;
    if (!m && this.gap(q) > this.near) return false;
    if (this.face(at.x, at.z, dt) < 0.3 && m) this.strike(m);
    return true;
  }
  /** Moves that need no foe: a friend is mended or fetched. */
  tend(): boolean {
    if (!this.still || this.rest > 0) return false;
    const m = MAGE_MOVES[this.id].findLast(
      ({ clip }) => this.waits[clip] <= 0 && WANTS[`${this.id}.${clip}`]?.(this) === true,
    );
    if (m) this.strike(m);
    return !!m;
  }
}
