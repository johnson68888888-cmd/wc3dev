// The seven towers of the court. Within a spring's ground they hand each other their spells: a frost mark one leaves is
// what the next one's bolt or flame sets off, and what the high tower counts.

import { BLADE, LANCE_HINGE, LANCE_SEAT, SENTENCE, SPIRE, SPIRE_DOME, type SpireId } from '../data/arcane-lab.ts';
import { SPIRE_AFTER } from '../data/arcane-spires.ts';
import type { P3 } from '../sky/act-kit.ts';
import { blast, nearest } from '../sky/blows.ts';
import type { By } from '../sky/war.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { towards } from './flight.ts';
import { WELLS, wellAt } from './marks.ts';
import { nextId, REALM, sign } from './realm.ts';
import { cutAlong, raiseFurrow, SPIRE_SPELLS, sweepAt } from './spire-acts.ts';
import { raiseWard, WARDS, type Ward } from './wards.ts';

export class Spire {
  readonly id: SpireId;
  readonly f: number;
  readonly x: number;
  readonly z: number;
  /** Way its barrel looks, a step ago too. */
  yaw: number;
  pyaw: number;
  /** Way the building itself stands: only the lance on its turntable follows a foe. */
  readonly front: number;
  /** The building it belongs to in a match, -1: none. */
  own = -1;
  /** Seconds into its cast, below 0: at rest. */
  t = -1;
  mark = 0;
  /** What it holds for its great blow, 0..1. */
  charge = 0;
  readonly aim = { x: 0, z: 0 };
  private rest = 0;
  private up = false;
  private down = 0;
  /** How far the lance's barrel is bowed towards its foe, a step ago too. */
  dip = 0;
  pdip = 0;
  /** The lance's cut: the middle of it, how far out it crosses, and pieces cut so far. */
  sweep = 0;
  far = 20;
  private foot: [number, number] = [0, 0];
  private cuts = BLADE.cuts as number;
  private cast = 0;

  constructor(id: SpireId, x: number, z: number, yaw: number, f: number) {
    this.id = id;
    this.f = f;
    this.x = x;
    this.z = z;
    this.yaw = this.pyaw = this.front = yaw;
    if (id === 'T01') WELLS.push({ x, z, r: SPIRE.T01.range, f, on: true, fed: 0, cast: 0 });
  }
  get by(): By {
    return { f: this.f, who: 0, key: 0, atk: 'magic' };
  }
  /** Where its spell leaves it. */
  muzzle(yaw = this.yaw, dip = this.dip): P3 {
    const { size, top, ahead } = SPIRE[this.id];
    const lance = this.id === 'T05';
    const way = lance ? yaw : this.front;
    let [up, out] = [top, ahead];
    if (lance) {
      const axle = LANCE_SEAT.y + LANCE_HINGE.y;
      const [h, d] = [top - axle, ahead - LANCE_SEAT.z];
      up = axle + h * Math.cos(dip) - d * Math.sin(dip);
      out = LANCE_SEAT.z + d * Math.cos(dip) + h * Math.sin(dip);
    }
    out *= size;
    return [this.x + Math.sin(way) * out, groundY(this.x, this.z) + up * size, this.z + Math.cos(way) * out];
  }
  /** Way, bow of the barrel and foot of the beam `u` of the way through its cut. */
  beamAt(u: number): { yaw: number; dip: number; foot: [number, number] } {
    const out = this.far;
    const yaw = this.sweep + sweepAt(out, u);
    return { yaw, dip: bowed(out), foot: [this.x + Math.sin(yaw) * out, this.z + Math.cos(yaw) * out] };
  }
  /** Its barrier while that holds. */
  get dome(): Ward | undefined {
    const w = this.id === 'T06' ? WARDS.find((d) => !d.who && d.x === this.x && d.z === this.z) : undefined;
    return w && w.left > 0 && w.held < SPIRE_DOME.bears ? w : undefined;
  }
  /** Takes its barrier away. */
  lower(): void {
    const k = this.id === 'T06' ? WARDS.findIndex((d) => !d.who && d.x === this.x && d.z === this.z) : -1;
    if (k >= 0) WARDS.splice(k, 1);
  }
  step(dt: number): void {
    this.pyaw = this.yaw;
    this.pdip = this.dip;
    const def = SPIRE[this.id];
    if (this.id === 'T06') this.shelter(dt);
    if (!def.dmg) return;
    if (this.id === 'T07') this.gather(dt);
    if (this.t >= 0) {
      const was = this.t;
      this.t += dt;
      this.follow(dt, was < def.windup - 0.25);
      if (was < def.windup && this.t >= def.windup) this.fire();
      if (this.id === 'T05') this.cutting(def.windup - this.t);
      if (this.t > def.windup + SPIRE_AFTER) this.t = -1;
      return;
    }
    this.rest -= dt;
    if (!this.seek(dt) || this.rest > 0 || (this.id === 'T07' && this.charge < 1)) return;
    this.rest = def.every;
    this.t = 0;
  }
  /** Settles on somebody in reach and turns to him. */
  private seek(dt: number): boolean {
    const def = SPIRE[this.id];
    if (!foe(this.mark)) this.mark = 0;
    const key = this.mark || nearest(this.by, this.x, this.z, def.range, 3);
    const q = foe(key);
    if (!q || Math.hypot(q.x - this.x, q.z - this.z) > def.range + 1) {
      this.mark = 0;
      return false;
    }
    this.mark = key;
    this.follow(dt, true);
    return true;
  }
  private follow(dt: number, tracks: boolean): void {
    const q = foe(this.mark);
    if (!q || !tracks) return;
    this.aim.x = q.x;
    this.aim.z = q.z;
    const off = Math.atan2(q.x - this.x, q.z - this.z) - this.yaw;
    const turn = Math.atan2(Math.sin(off), Math.cos(off));
    this.yaw += Math.sign(turn) * Math.min(Math.abs(turn), 2.6 * dt);
    this.far = Math.min(SPIRE.T05.range, Math.max(13, Math.hypot(q.x - this.x, q.z - this.z) + 2.5));
    this.dip += (bowed(this.far) - this.dip) * Math.min(1, 5 * dt);
  }
  private shelter(dt: number): void {
    if (this.dome) return;
    // broken: it needs a while before it stands again
    if (this.up) {
      this.up = false;
      this.lower();
      // what it stopped goes back out at once
      sign('backlash', this.x, groundY(this.x, this.z), this.z, 0, SPIRE_DOME.bursts);
      blast(this.by, this.x, this.z, SPIRE_DOME.bursts, SPIRE_DOME.dmg, { rim: 0.6, push: 4, stun: 0.8 });
      this.down = SPIRE_DOME.back;
    }
    this.down -= dt;
    if (this.down > 0) return;
    this.up = true;
    raiseWard({
      who: 0,
      f: this.f,
      x: this.x,
      z: this.z,
      yaw: 0,
      r: SPIRE_DOME.r,
      half: 4,
      until: REALM.time + 1e6,
      left: SPIRE_DOME.shots,
    });
    sign('domeup', this.x, groundY(this.x, this.z), this.z, 0, SPIRE_DOME.r);
  }
  /** It fills by itself, and by a leap with each pairing of the spring it stands by. */
  private gather(dt: number): void {
    if (this.t >= 0) return;
    const w = wellAt(this.f, this.x, this.z);
    this.charge = Math.min(1, this.charge + dt / SENTENCE.alone + (w?.fed ?? 0) / SENTENCE.needs);
    if (w) w.fed = 0;
  }
  private fire(): void {
    const { by, x, z, mark, aim } = this;
    const { dmg } = SPIRE[this.id];
    this.cast = nextId();
    const from = this.muzzle();
    const to = towards(mark, aim);
    sign(`cast-${this.id}`, ...from, this.yaw, 1, to);
    this.cuts = 0;
    this.foot = this.beamAt(0).foot;
    SPIRE_SPELLS[this.id]?.({ by, cast: this.cast, dmg, from, to, mark, x, z, linked: !!wellAt(this.f, x, z) });
    if (this.id === 'T07') this.charge = 0;
  }
  /** Once it has settled on its foe it swings out to where its cut begins, `left` seconds before the beam. */
  private cutting(left: number): void {
    if (left <= 0) this.slice();
    else if (left >= 0.25) this.sweep = this.yaw;
    else {
      const u = 1 - left / 0.25;
      this.yaw = this.sweep + sweepAt(this.far, 0) * u * u * (3 - 2 * u);
    }
  }
  /** The foot of the beam goes its way and cuts piece after piece. */
  private slice(): void {
    const u = Math.min(1, (this.t - SPIRE.T05.windup) / BLADE.lasts);
    if (this.cuts >= BLADE.cuts) return;
    Object.assign(this, { yaw: this.beamAt(u).yaw, dip: this.beamAt(u).dip });
    while (this.cuts < BLADE.cuts && u >= (this.cuts + 1) / BLADE.cuts) {
      this.cuts++;
      const { foot } = this.beamAt(this.cuts / BLADE.cuts);
      cutAlong(this.by, this.cast, this.foot, foot, SPIRE.T05.dmg);
      this.foot = foot;
    }
    if (this.cuts === BLADE.cuts) raiseFurrow(this.by, this.cast, this.x, this.z, this.sweep, this.far, SPIRE.T05.dmg);
  }
}
/** Bow of the lance's barrel for a foot `out` metres off. */
const bowed = (out: number): number => {
  const { size, top, ahead } = SPIRE.T05;
  return Math.min(BLADE.dip, Math.atan2(top * size, out - ahead * size));
};
export const SPIRES: Spire[] = [];
