// The seven towers of the court. Within a spring's ground they hand each other their spells: a frost mark one leaves is
// what the next one's bolt or flame sets off, and what the high tower counts.

import { BLADE, SENTENCE, SPIRE, SPIRE_DOME, type SpireId } from '../data/arcane-lab.ts';
import type { P3 } from '../sky/act-kit.ts';
import { blast, nearest } from '../sky/blows.ts';
import type { By } from '../sky/war.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { towards } from './flight.ts';
import { WELLS, wellAt } from './marks.ts';
import { nextId, REALM, sign } from './realm.ts';
import { cutAcross, SPIRE_SPELLS } from './spire-acts.ts';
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
  /** Seconds into its cast, below 0: at rest. */
  t = -1;
  mark = 0;
  /** What it holds for its great blow, 0..1. */
  charge = 0;
  readonly aim = { x: 0, z: 0 };
  private rest = 0;
  private dome: Ward | undefined;
  private down = 0;
  /** The lance's sweep: where it began, and slices cut so far. */
  private sweep = 0;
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
  muzzle(): P3 {
    const { top, ahead } = SPIRE[this.id];
    const way = this.id === 'T05' ? this.yaw : this.front;
    return [this.x + Math.sin(way) * ahead, groundY(this.x, this.z) + top, this.z + Math.cos(way) * ahead];
  }
  /** The barrier is up. */
  get sheltering(): boolean {
    return !!this.dome && WARDS.includes(this.dome) && this.dome.left > 0;
  }
  step(dt: number): void {
    this.pyaw = this.yaw;
    const def = SPIRE[this.id];
    if (this.id === 'T06') this.shelter(dt);
    if (!def.dmg) return;
    if (this.id === 'T07') this.gather();
    if (this.t >= 0) {
      const was = this.t;
      this.t += dt;
      this.follow(dt, was < def.windup - 0.25);
      if (was < def.windup && this.t >= def.windup) this.fire();
      if (this.id === 'T05' && this.t >= def.windup) this.slice();
      if (this.t > def.windup + 1.3) this.t = -1;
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
  }
  private shelter(dt: number): void {
    if (this.sheltering) return;
    // broken: it needs a while before it stands again
    if (this.dome) {
      this.dome = undefined;
      // what it stopped goes back out at once
      sign('backlash', this.x, groundY(this.x, this.z), this.z, 0, SPIRE_DOME.bursts);
      blast(this.by, this.x, this.z, SPIRE_DOME.bursts, SPIRE_DOME.dmg, { rim: 0.6, push: 4, stun: 0.8 });
      this.down = SPIRE_DOME.back;
    }
    this.down -= dt;
    if (this.down > 0) return;
    this.dome = raiseWard({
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
  /** It counts the pairings of the spring it stands by. */
  private gather(): void {
    const w = wellAt(this.f, this.x, this.z);
    if (!w || this.t >= 0) return;
    this.charge = Math.min(1, w.fed / SENTENCE.needs);
  }
  private fire(): void {
    const { by, x, z, mark, aim } = this;
    const { dmg } = SPIRE[this.id];
    this.cast = nextId();
    const from = this.muzzle();
    const to = towards(mark, aim);
    sign(`cast-${this.id}`, ...from, this.yaw, 1, to);
    this.sweep = this.yaw;
    this.cuts = 0;
    SPIRE_SPELLS[this.id]?.({ by, cast: this.cast, dmg, from, to, mark, x, z, linked: !!wellAt(this.f, x, z) });
    if (this.id !== 'T07') return;
    this.charge = 0;
    for (const w of WELLS) if (w === wellAt(this.f, x, z)) w.fed = 0;
  }
  /** The lance swings through its fan with the beam on, and cuts slice after slice. */
  private slice(): void {
    const u = Math.min(1, (this.t - SPIRE.T05.windup) / BLADE.lasts);
    this.yaw = this.sweep + BLADE.half * (2 * u * u * (3 - 2 * u) - 1);
    if (this.cuts >= BLADE.cuts || u < (this.cuts + 0.5) / BLADE.cuts) return;
    this.cuts++;
    cutAcross(this.by, this.cast, this.x, this.z, this.yaw, SPIRE.T05.dmg);
  }
}
export const SPIRES: Spire[] = [];
