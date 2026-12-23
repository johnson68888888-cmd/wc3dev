// The bone emperor on screen: his body, and the air his hands move.
import * as T from 'three/webgpu';
import { dice } from '../fx/dice.ts';
import { groundY } from '../world/heights.ts';
import { BONE, type Brood, CLOD } from './brood.ts';
import { CalamityBody } from './calamity-body.ts';
import type { BoneEmperor } from './emperor.ts';
import { flareDial, graveBone, SOUL } from './grave-fire.ts';

/** By clip: when the fire in him starts to rise, and when it is let go. */
const CHARGE: Readonly<Record<string, readonly [from: number, to: number]>> = {
  Decree: [0.15, 0.97],
  Rake: [0.2, 1],
  Cage: [0.05, 0.5],
  Knell: [0.1, 1.15],
  Uproot: [0.2, 2.26],
  Birth: [0.3, 3.17],
};
const TIPS = ['FR03', 'FR13', 'FR23', 'FR33', 'FR43', 'FL03', 'FL13', 'FL23', 'FL33', 'FL43'] as const;
/** Seconds a streak lasts, metres between its pieces, and the speeds (m/s) at which it begins and is at its full. */
const STREAK = { lasts: 0.17, step: 0.5, from: 13, full: 34 } as const;
/** Where the fingertips were at a moment, and how hot each of them ran: x, y, z, heat. */
interface Trace {
  at: number;
  tips: Float32Array;
}
const spot = new T.Vector3();
export class EmperorBody {
  private readonly flare = flareDial();
  readonly body = new CalamityBody('K24', (src) => graveBone(src, this.flare));
  private past: Trace[] = [];
  private clock = 0;

  show(m: BoneEmperor, dt: number, a: number, lag: number): void {
    if (this.body.show(m, dt, a, lag) && !m.down) this.body.mark(m, [0], 3.6);
    const [from, to] = CHARGE[m.clip] ?? [0, 0];
    const rise = to && m.t < to ? Math.max(0, (m.t - from) / (to - from)) ** 2 : 0;
    const spentFire = to && m.t >= to ? Math.exp(-(m.t - to) * 2.4) : 0;
    const flare = m.down ? 0.4 * Math.exp(-m.t) : 0.28 + 1.6 * rise + 2.4 * spentFire;
    this.flare.value += (flare - this.flare.value) * (1 - Math.exp(-dt * 14));
    if (dt > 0) this.remember(dt, to > 0);
  }
  /** Only a blow leaves fire behind; his gait is as quick at times, and it would flicker there. */
  private remember(dt: number, blow: boolean): void {
    this.clock += dt;
    const last = this.past[0]?.tips;
    const tips = new Float32Array(TIPS.length * 4);
    const ease = 1 - Math.exp(-dt * 26);
    for (const [k, name] of TIPS.entries()) {
      const i = k * 4;
      const p = this.body.bone(name);
      const moved = last ? Math.hypot(p.x - last[i], p.y - last[i + 1], p.z - last[i + 2]) : 0;
      const quick = (moved / dt - STREAK.from) / (STREAK.full - STREAK.from);
      const want = blow && moved < 6 ? Math.min(1, Math.max(0, quick)) : 0;
      const was = last ? last[i + 3] : 0;
      tips.set([p.x, p.y, p.z, moved < 6 ? was + (want - was) * ease : 0], i);
    }
    this.past.unshift({ at: this.clock, tips });
    this.past = this.past.filter((p) => this.clock - p.at < STREAK.lasts);
  }
  /** Fire torn off his fingertips: one unbroken streak along the way each of them has come. */
  private streaks(s: Brood): void {
    for (let k = 0; k + 1 < this.past.length; k++)
      for (let i = 0; i < TIPS.length * 4; i += 4) this.stretch(s, this.past[k], this.past[k + 1], i);
  }
  private stretch(s: Brood, a: Trace, b: Trace, i: number): void {
    const [p, q] = [a.tips, b.tips];
    if (p[i + 3] < 0.03 || q[i + 3] < 0.03) return;
    const [dx, dy, dz] = [p[i] - q[i], p[i + 1] - q[i + 1], p[i + 2] - q[i + 2]];
    const far = Math.hypot(dx, dy, dz) || 1;
    const v = 16 / far;
    const n = Math.ceil(far / STREAK.step);
    for (let e = 0; e < n; e++) {
      const u = e / n;
      const left = 1 - (this.clock - a.at + (a.at - b.at) * u) / STREAK.lasts;
      const hot = (p[i + 3] + (q[i + 3] - p[i + 3]) * u) * left;
      // burnt out: soot would hang there as black beads
      if (hot < 0.22) continue;
      s.pyre.gob(
        p[i] - dx * u,
        p[i + 1] - dy * u,
        p[i + 2] - dz * u,
        dx * v,
        dy * v,
        dz * v,
        0.62 * hot,
        0.5 + 0.5 * hot,
      );
    }
  }
  breathe(s: Brood, m: BoneEmperor): void {
    const t = m.t;
    this.streaks(s);
    if (!m.down) {
      const p = this.body.bone('Head');
      s.air.glow(p.x, p.y, p.z, 1.5 + 0.4 * this.flare.value, SOUL, 0.2 + 0.2 * this.flare.value);
    }
    if (m.clip === 'Knell' && t > 0.55 && t < 1.12) this.drawnIn(s, t - 0.55);
    if (m.clip === 'Uproot' && t > 0.85 && t < 2.2) this.strain(s, t);
  }
  /** The air between his arms goes to him before the clap. */
  private drawnIn(s: Brood, b: number): void {
    const { x, z } = this.body.root.position;
    const yaw = this.body.root.rotation.y + Math.PI / 2;
    for (let i = 0; i < 36; i++) {
      const u = (b * 2.4 + dice(i, 1)) % 1;
      if (b - u / 2.4 < 0) continue;
      const side = (i % 2 ? 1 : -1) * (1 - u) * (3 + 4 * dice(i, 2));
      const ahead = 10.8 - 4 * dice(i, 3) * u;
      const [px, pz] = [
        x + Math.sin(yaw) * ahead + Math.cos(yaw) * side,
        z + Math.cos(yaw) * ahead - Math.sin(yaw) * side,
      ];
      s.dust(px, groundY(px, pz) + 0.4 + 4.6 * u * u, pz, 1 - 0.4 * u, i, 0.2 + 0.5 * u, i % 3 ? CLOD : BONE);
    }
  }
  /** Dust shaken out of his arms while he pulls. */
  private strain(s: Brood, t: number): void {
    for (const [k, name] of ['ForeR', 'ForeL', 'ReachR', 'ReachL'].entries()) {
      spot.copy(this.body.bone(name));
      for (let i = 0; i < 4; i++) {
        const u = (t * 1.7 + dice(i + k * 5, 1)) % 1;
        const y = spot.y - 3.5 * u * u;
        if (y > 0.1)
          s.dust(
            spot.x + (dice(i, 2 + k) - 0.5) * 1.6,
            y,
            spot.z + (dice(i, 7 + k) - 0.5) * 1.6,
            0.5 + u,
            i + k * 9,
            0.25 + u * 0.7,
            BONE,
          );
      }
    }
  }
}
