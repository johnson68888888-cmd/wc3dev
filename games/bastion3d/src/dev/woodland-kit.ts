// Small pieces the Thornwood actors share: footfall dust, breath clouds, the strike clock and a stroke that follows a
// bone through its swing. Each keeps only what was shed in the world; a clock jump forgets it.
import * as T from 'three/webgpu';
import { STRIKE_PHASE } from '../data/canyon-lab.ts';
import { dice } from '../fx/cards.ts';
import { EARTH, type Moment, type Rgb, type WoodlandFx } from './woodland-fx.ts';
import { anchor, Feet, History } from './woodland-track.ts';

const q = new T.Vector3();
const d = new T.Vector3();

/** Seconds since this actor's blow landed, or a large negative number when it is not attacking. */
export function strikeAge(m: Moment): number {
  return m.phase >= 0 ? (m.phase - STRIKE_PHASE) * m.duration : -9;
}

/** True on the one frame the blow lands. */
export class Blow {
  private last = -9;
  landed(m: Moment): boolean {
    const age = strikeAge(m);
    const now = this.last < 0 && age >= 0 && !m.jump;
    this.last = age;
    return now;
  }
}

/** Footfalls that kick up a little soil and scuff the ground. `kick` is puff size in metres; `churn` 0..0.5. */
export class Treads {
  private readonly feet: Feet;
  private readonly marks = new History(24);
  private readonly kick: number;
  private readonly churn: number;
  private readonly tint: Rgb;

  constructor(root: T.Object3D, bones: readonly string[], kick: number, churn: number, tint: Rgb = EARTH) {
    this.feet = new Feet(root, bones);
    this.kick = kick;
    this.churn = churn;
    this.tint = tint;
  }

  draw(fx: WoodlandFx, m: Moment): void {
    if (m.jump) this.marks.clear();
    this.feet.step(m.jump, (at, foot) => {
      if (this.churn > 0) fx.ground.strike(at.x, at.z, this.kick * 0.6, this.churn, 0.7);
      this.marks.add(m.t, at, foot);
    });
    if (m.view > 70) return;
    const r = this.kick;
    this.marks.each(m.t, 1.1, (age, s, n) => {
      const u = age / 1.1;
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + dice(n, i) * 1.4;
        const out = r * (0.3 + 0.9 * Math.sqrt(u));
        q.set(s.x + Math.cos(a) * out, s.y + r * (0.25 + 0.5 * u), s.z + Math.sin(a) * out);
        fx.dust(q, r * (0.6 + 1.1 * u), n + i, u, this.tint);
      }
    });
  }
}

/** Breath from a nose anchor: a few puffs every `period` seconds that roll ahead and widen in still air. */
export class Breath {
  readonly nose: T.Object3D;
  private readonly root: T.Object3D;
  private readonly clouds = new History(16);
  private readonly size: number;
  private readonly period: number;
  private readonly tint?: Rgb;

  constructor(root: T.Object3D, bone: string, point: readonly [number, number, number], period: number, tint?: Rgb) {
    this.root = root;
    this.nose = anchor(root, bone, point);
    this.size = root.scale.x;
    this.period = period;
    this.tint = tint;
  }

  /** `hard` forces a snort now, as before a charge. */
  draw(fx: WoodlandFx, m: Moment, hard = false): void {
    if (m.jump) this.clouds.clear();
    if ((m.t / this.period) % 1 < 0.12 || hard) {
      this.nose.getWorldPosition(q);
      this.clouds.add(m.t, q, this.root.rotation.y, hard ? 0.07 : 0.16);
    }
    if (m.view > 60) return;
    const s = this.size;
    this.clouds.each(m.t, 1.5, (age, c, n) => {
      const u = age / 1.5;
      const ahead = (0.05 + 0.22 * Math.sqrt(u)) * s;
      const drift = (dice(n, 3) - 0.5) * 0.08 * s * u;
      d.set(c.x + Math.sin(c.k) * ahead + Math.cos(c.k) * drift, c.y - 0.04 * s * u, c.z + Math.cos(c.k) * ahead);
      fx.vapour(d, (0.05 + 0.17 * u) * s, n, u, this.tint);
    });
  }
}

/** A short fading stroke behind a bone point (spear tip, tusk, root fist) through the fast part of its swing. */
export class Swing {
  private readonly tip: T.Object3D;
  private readonly path = new History(10);
  private readonly tint: Rgb;
  private readonly width: number;

  constructor(tip: T.Object3D, width: number, tint: Rgb) {
    this.tip = tip;
    this.width = width;
    this.tint = tint;
  }

  /** Strokes only while `live`; the ribbon narrows and fades over `life` seconds. */
  draw(fx: WoodlandFx, m: Moment, live: boolean, life = 0.16): void {
    if (m.jump) this.path.clear();
    if (live) this.path.add(m.t, this.tip.getWorldPosition(q), 0, 0.012);
    let prev: { x: number; y: number; z: number } | undefined;
    let young = 0;
    this.path.each(m.t, life, (age, s) => {
      if (prev) {
        d.set(prev.x - s.x, prev.y - s.y, prev.z - s.z);
        const length = d.length();
        if (length > 0.02 && length < 4) {
          q.set(s.x, s.y, s.z);
          fx.ribbon(q, d.divideScalar(length), length, this.width, age / life, young / life, this.tint);
        }
      }
      prev = s;
      young = age;
    });
  }
}
