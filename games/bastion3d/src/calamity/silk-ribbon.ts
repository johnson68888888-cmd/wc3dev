// The ribbon of blood behind the dancing sword: one length of silk along the way its point has gone, hanging where time
// hung it.
import { uniform } from 'three/tsl';
import * as T from 'three/webgpu';
import { type Floor, tipAt, WALTZ } from '../data/calamity-waltz.ts';
import type { BloodDial } from './blood-ink.ts';
import { unit } from './crags.ts';
import { floorY } from './lens.ts';
import { silkRibbon } from './waltz-ink.ts';

const [ALONG, ACROSS] = [300, 5];
/** Metres it is wide. */
const WIDE = 1.9;
/** The second at which it leaves the sword's point. */
const BEGINS = 1.85;
export class SilkRibbon {
  readonly mesh: T.Mesh;
  private readonly gone: BloodDial = uniform(0);
  private readonly light: BloodDial = uniform(0);
  private readonly at = new T.BufferAttribute(new Float32Array(ALONG * ACROSS * 3), 3).setUsage(T.DynamicDrawUsage);
  private readonly face = new T.BufferAttribute(new Float32Array(ALONG * ACROSS * 3), 3).setUsage(T.DynamicDrawUsage);
  private readonly silk = new T.BufferAttribute(new Float32Array(ALONG * ACROSS * 2), 2).setUsage(T.DynamicDrawUsage);
  private readonly way = new T.Vector3();
  private readonly over = new T.Vector3();

  constructor() {
    const index: number[] = [];
    for (let i = 0; i + 1 < ALONG; i++)
      for (let j = 0; j + 1 < ACROSS; j++) {
        const k = i * ACROSS + j;
        index.push(k, k + 1, k + ACROSS, k + 1, k + ACROSS + 1, k + ACROSS);
      }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', this.at).setAttribute('normal', this.face).setAttribute('aSilk', this.silk);
    geo.setIndex(index);
    this.mesh = new T.Mesh(geo, silkRibbon(this.gone, this.light));
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.visible = false;
  }
  /** As it hangs at second `t` of the clip; `drifts`: the slowed clock its folds move by. */
  show(f: Floor, t: number, drifts: number): void {
    const tight = unit((t - WALTZ.runs) / 0.07);
    this.gone.value = unit((t - WALTZ.runs - 0.05) / 0.32);
    this.light.value = 0.1 * unit((t - WALTZ.ends) / 0.5) + 0.5 * tight;
    const upTo = Math.min(t, WALTZ.ends);
    this.mesh.visible = upTo > BEGINS + 0.02 && this.gone.value < 1;
    if (!this.mesh.visible) return;
    const span = upTo - BEGINS;
    let long = 0;
    let last = tipAt(f, BEGINS);
    for (let i = 0; i < ALONG; i++) {
      const u = i / (ALONG - 1);
      const p = tipAt(f, BEGINS + span * u);
      const q = tipAt(f, BEGINS + span * u + 0.004);
      long += Math.hypot(p[0] - last[0], p[2] - last[2]);
      last = p;
      this.way.set(q[0] - p[0], 0, q[2] - p[2]);
      if (this.way.lengthSq() < 1e-8) this.way.set(0, 0, 1);
      this.way.normalize();
      // a point at both ends, and folds that wander along it
      const wide = WIDE * unit(u * 7) ** 0.6 * unit((1 - u) * 26 + 0.12) * (1 - 0.6 * tight);
      const calm = 1 - tight;
      const roll = calm * (0.75 * Math.sin(long * 0.13 + drifts * 2.2) + 0.35 * Math.sin(long * 0.31 - drifts * 1.7));
      const lift =
        calm * (1.5 * Math.sin(long * 0.09 + 1) + 0.7 * Math.sin(long * 0.23 + drifts * 1.5)) * unit((1 - u) * 9);
      this.row(i, [p[0], floorY(p[0], p[2]) + p[1] + lift, p[2]], roll, wide, long);
    }
    for (const a of [this.at, this.face, this.silk]) a.needsUpdate = true;
  }
  private row(i: number, p: readonly number[], roll: number, wide: number, long: number): void {
    const { way, over } = this;
    // down, rolled about its length
    over.set(-way.z * Math.sin(roll), -Math.cos(roll), way.x * Math.sin(roll));
    const out = [way.z * Math.cos(roll), -Math.sin(roll), -way.x * Math.cos(roll)];
    for (let j = 0; j < ACROSS; j++) {
      const v = j / (ACROSS - 1);
      const belly = 0.5 * Math.sin(Math.PI * v) * Math.sin(long * 0.4);
      const k = i * ACROSS + j;
      const own = (n: number, o: number) => p[n] + o * wide * (v - 0.2) + out[n] * belly;
      this.at.setXYZ(k, own(0, over.x), own(1, over.y), own(2, over.z));
      const tip = Math.cos(Math.PI * v) * Math.sin(long * 0.4) * 0.6;
      this.face.setXYZ(k, out[0] - over.x * tip, out[1] - over.y * tip, out[2] - over.z * tip);
      this.silk.setXY(k, long, v);
    }
  }
}
