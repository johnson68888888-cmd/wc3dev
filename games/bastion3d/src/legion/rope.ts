// A hanging chain: points held apart by iron links, pulled at both ends, whipping back once it parts.
import type { Vector3 } from 'three/webgpu';

const STEP = 1 / 90;
const GRAVITY = 15;

export class Rope {
  readonly at: Vector3[] = [];
  private readonly was: Vector3[] = [];
  private readonly link: number;
  /** Index of the link that gave way, or -1. */
  cut = -1;
  /** The first end has slipped off. */
  loose = false;
  private spare = 0;

  constructor(from: Vector3, to: Vector3, count: number, slack: number) {
    this.link = (from.distanceTo(to) * slack) / count;
    for (let i = 0; i <= count; i++) {
      this.at.push(from.clone().lerp(to, i / count));
      this.was.push(this.at[i].clone());
    }
  }

  /** Parts at `share` of its length. Both ends fly back along the pull at `speed` m/s. */
  snap(share: number, speed: number): void {
    const n = this.at.length - 1;
    this.cut = Math.max(1, Math.min(n - 2, Math.round(share * n)));
    const pull = this.at[n].clone().sub(this.at[0]).normalize();
    for (let i = 1; i < n; i++) {
      const near = 1 - Math.min(1, Math.abs(i - this.cut - 0.5) / (n / 2));
      this.was[i].addScaledVector(pull, (i <= this.cut ? 1 : -1) * near * speed * STEP);
      this.was[i].y -= near * speed * 0.4 * STEP;
    }
  }

  /** Moves it on by `dt` s with its ends held at `from` and `to`. */
  step(dt: number, from: Vector3, to: Vector3): void {
    this.spare = Math.min(this.spare + dt, STEP * 8);
    while (this.spare >= STEP) {
      this.spare -= STEP;
      this.fall();
      for (let k = 0; k < 10; k++) this.hold(from, to);
    }
  }

  private fall(): void {
    for (let i = 0; i < this.at.length; i++) {
      const p = this.at[i];
      const w = this.was[i];
      const x = p.x + (p.x - w.x) * 0.985;
      const y = p.y + (p.y - w.y) * 0.985 - GRAVITY * STEP * STEP;
      const z = p.z + (p.z - w.z) * 0.985;
      w.copy(p);
      p.set(x, y, z);
      if (y > 0.07) continue;
      // iron on the ground stays where it fell
      p.set(w.x + (x - w.x) * 0.4, 0.07, w.z + (z - w.z) * 0.4);
    }
  }

  private hold(from: Vector3, to: Vector3): void {
    const n = this.at.length - 1;
    if (!this.loose) this.at[0].copy(from);
    this.at[n].copy(to);
    for (let i = 0; i < n; i++) {
      if (i === this.cut) continue;
      const a = this.at[i];
      const b = this.at[i + 1];
      const d = a.distanceTo(b);
      if (d <= this.link) continue;
      const k = (d - this.link) / d;
      const free = i > 0 || this.loose;
      const far = i + 1 < n;
      const share = free && far ? 0.5 : 1;
      const dx = (b.x - a.x) * k * share;
      const dy = (b.y - a.y) * k * share;
      const dz = (b.z - a.z) * k * share;
      if (free) a.set(a.x + dx, a.y + dy, a.z + dz);
      if (far) b.set(b.x - dx, b.y - dy, b.z - dz);
    }
  }
}
