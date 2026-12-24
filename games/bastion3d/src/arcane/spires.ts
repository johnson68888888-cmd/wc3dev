// The seven towers of the court. Within a spring's ground they hand each other their spells: a frost mark one leaves is
// what the next one's bolt or flame sets off, and what the high tower counts.

import { SPIRE, type SpireId } from '../data/arcane-lab.ts';
import type { P3 } from '../sky/act-kit.ts';
import { blast, inDisc, nearest, rake } from '../sky/blows.ts';
import type { By } from '../sky/war.ts';
import { foe } from '../units/foes.ts';
import { groundY } from '../world/heights.ts';
import { DEEDS, LANDS } from './acts.ts';
import { chainOn } from './acts-rank.ts';
import { shoot, towards } from './flight.ts';
import { chill, pair, WELLS, wellAt } from './marks.ts';
import { fallsDue, nextId, REALM, sign } from './realm.ts';
import { raiseWard, WARDS, type Ward } from './wards.ts';

const TAU = Math.PI * 2;
/** Pairings the high tower waits for, and seconds a mark warns before the blow. */
export const SPIRE_DOOM = { needs: 4, warns: 1.3, r: 6.5 } as const;
const DOME = { r: 8, shots: 18, back: 7 } as const;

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
      if (this.t > def.windup + 0.9) this.t = -1;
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
      this.down = DOME.back;
    }
    this.down -= dt;
    if (this.down > 0) return;
    this.dome = raiseWard({
      who: 0,
      f: this.f,
      x: this.x,
      z: this.z,
      yaw: 0,
      r: DOME.r,
      half: 4,
      until: REALM.time + 1e6,
      left: DOME.shots,
    });
    sign('domeup', this.x, groundY(this.x, this.z), this.z, 0, DOME.r);
  }
  /** It counts the pairings of the spring it stands by. */
  private gather(): void {
    const w = wellAt(this.f, this.x, this.z);
    if (!w || this.t >= 0) return;
    this.charge = Math.min(1, w.fed / SPIRE_DOOM.needs);
  }
  private fire(): void {
    const { by, x, z, mark, aim } = this;
    const { dmg } = SPIRE[this.id];
    const hand = { by, cast: nextId(), dmg };
    const from = this.muzzle();
    const to = towards(mark, aim);
    sign(`cast-${this.id}`, ...from, this.yaw, 1, to);
    if (this.id === 'T02') shoot('fireball', hand, from, to, { speed: 20, dmg, splash: 2.6, mark, arc: 1.5 });
    else if (this.id === 'T03') chainOn(hand, from, mark, wellAt(this.f, x, z) ? 5 : 3, 7);
    else if (this.id === 'T04')
      for (let k = -1; k <= 1; k++)
        shoot('shard', hand, from, [to[0] + k * 1.5, to[1], to[2] + (k ? 1 : 0)], {
          speed: 25,
          dmg,
          splash: 1.6,
          bend: k * 2,
        });
    else if (this.id === 'T05') {
      sign('lancet', ...from, this.yaw, 26, to);
      rake(by, x, z, this.yaw, 2, 28, 0.9, dmg, { push: 0.8 });
    } else if (this.id === 'T07') this.doom(dmg, hand.cast);
  }
  /** The thickest crowd in reach, warned and then struck by five stars. */
  private doom(dmg: number, cast: number): void {
    const { by, x, z } = this;
    const all = inDisc(by, x, z, SPIRE.T07.range).slice(0, 60);
    let best = { n: -1, x: this.aim.x, z: this.aim.z };
    for (const q of all) {
      const n = all.filter((o) => Math.hypot(o.x - q.x, o.z - q.z) < SPIRE_DOOM.r).length;
      if (n > best.n) best = { n, x: q.x, z: q.z };
    }
    sign('omen', best.x, groundY(best.x, best.z), best.z, 0, SPIRE_DOOM.r, this.muzzle());
    for (let k = 0; k < 5; k++) {
      const out = k ? SPIRE_DOOM.r * 0.6 : 0;
      const turn = (k / 4) * TAU;
      fallsDue(
        SPIRE_DOOM.warns + k * 0.13,
        'doom',
        by,
        cast,
        best.x + Math.sin(turn) * out,
        best.z + Math.cos(turn) * out,
        {
          size: k ? 3 : 4.6,
          dmg,
        },
      );
    }
    this.charge = 0;
    for (const w of WELLS) if (w === wellAt(this.f, x, z)) w.fed = 0;
  }
}
export const SPIRES: Spire[] = [];

DEEDS.doom = ({ by, x, z, size, dmg }) => {
  sign('doom', x, groundY(x, z), z, 0, size);
  blast(by, x, z, size, dmg, { push: 1.6, stun: 0.6 });
};
LANDS.fireball = (s) => {
  for (const q of inDisc(s.by, s.x, s.z, s.splash)) if (pair('steam', s.by, q.key, s.dmg, s.cast)) return;
};
LANDS.shard = (s) => {
  for (const q of inDisc(s.by, s.x, s.z, s.splash)) chill(q.key);
};
