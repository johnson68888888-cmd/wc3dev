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
/** Pictures a fingertip is remembered for, and the speed (m/s) from which it leaves fire behind. */
const [KEPT, SWIFT] = [9, 15];
const spot = new T.Vector3();
export class EmperorBody {
  private readonly flare = flareDial();
  readonly body = new CalamityBody('K24', (src) => graveBone(src, this.flare));
  private readonly past: Float32Array[] = [];

  show(m: BoneEmperor, dt: number, a: number, lag: number): void {
    if (this.body.show(m, dt, a, lag) && !m.down) this.body.mark(m, [0], 3.6);
    const [from, to] = CHARGE[m.clip] ?? [0, 0];
    const rise = to && m.t < to ? Math.max(0, (m.t - from) / (to - from)) ** 2 : 0;
    const spentFire = to && m.t >= to ? Math.exp(-(m.t - to) * 2.4) : 0;
    this.flare.value = m.down ? 0.4 * Math.exp(-m.t) : 0.4 + 1.5 * rise + 2.4 * spentFire;
    if (dt > 0) this.remember(dt);
  }
  private remember(dt: number): void {
    const now = new Float32Array(TIPS.length * 4);
    const last = this.past[0];
    for (const [i, name] of TIPS.entries()) {
      const p = this.body.bone(name);
      const moved = last ? Math.hypot(p.x - last[i * 4], p.y - last[i * 4 + 1], p.z - last[i * 4 + 2]) : 0;
      now.set([p.x, p.y, p.z, moved > 4 ? 0 : moved / dt], i * 4);
    }
    this.past.unshift(now);
    this.past.length = Math.min(this.past.length, KEPT);
  }
  /** Fire torn off his fingertips where they are swift. */
  private streaks(s: Brood): void {
    for (let k = 0; k + 1 < this.past.length; k++) {
      const [a, b] = [this.past[k], this.past[k + 1]];
      const left = 1 - k / KEPT;
      for (let i = 0; i < a.length; i += 4) {
        if (a[i + 3] < SWIFT) continue;
        const [vx, vy, vz] = [a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]];
        const far = Math.hypot(vx, vy, vz) || 1;
        const v = 14 / far;
        s.pyre.gob(a[i], a[i + 1], a[i + 2], vx * v, vy * v, vz * v, 0.75 * left, 0.35 + 0.65 * left);
      }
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
