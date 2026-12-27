// Three outward-facing chips on each chilled body. Only the target key changes their orientation.
// Use submission order as the slot so adjacent ids and large waves have the same bounded cost.
import * as T from 'three/webgpu';
import type { Obsidian } from '../calamity/obsidian.ts';
import type { Foe } from '../units/foes.ts';

const UP = new T.Vector3(0, 1, 0);
const SCALE = new T.Vector3(0.4, 0.55, 0.4);
const at = new T.Vector3();
const way = new T.Vector3();
const spin = new T.Quaternion();
const q = new T.Quaternion();
const pose = new T.Matrix4();
const PER_TARGET = 3;
export class FrostPoses {
  private readonly keys: Float64Array;
  private readonly poses: Float32Array;
  private readonly c: Float64Array;
  private readonly s: Float64Array;
  private count = 0;

  constructor(limit: number) {
    const n = Math.ceil(limit / PER_TARGET);
    this.keys = new Float64Array(n).fill(Number.NaN);
    this.poses = new Float32Array(n * PER_TARGET * 16);
    this.c = new Float64Array(n * PER_TARGET);
    this.s = new Float64Array(n * PER_TARGET);
  }

  private orient(i: number, key: number): void {
    this.keys[i] = key;
    for (let k = 0; k < PER_TARGET; k++) {
      const j = i * PER_TARGET + k;
      const turn = key + k * 2.1;
      this.c[j] = Math.cos(turn);
      this.s[j] = Math.sin(turn);
      way.set(this.c[j] * 0.7, 1, this.s[j] * 0.7).normalize();
      q.setFromUnitVectors(UP, way).multiply(spin.setFromAxisAngle(UP, turn));
      pose.compose(at, q, SCALE).toArray(this.poses, j * 16);
    }
  }

  /** Number of instances queued, checked against the space left by other spells. */
  place(body: Foe, y: number): number {
    const i = this.count;
    if (i >= this.keys.length) return i * PER_TARGET;
    if (this.keys[i] !== body.key) this.orient(i, body.key);
    for (let k = 0; k < PER_TARGET; k++) {
      const j = i * PER_TARGET + k;
      this.poses[j * 16 + 12] = body.x + this.c[j] * body.r * 0.9;
      this.poses[j * 16 + 13] = y + 0.12 + k * 0.05;
      this.poses[j * 16 + 14] = body.z + this.s[j] * body.r * 0.9;
    }
    return ++this.count * PER_TARGET;
  }

  flush(out: Obsidian['chips']): void {
    out.batch(this.poses, this.count * PER_TARGET, 0.9, 0);
    this.count = 0;
  }
}
