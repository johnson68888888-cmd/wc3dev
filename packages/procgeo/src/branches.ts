// Recursive branching (bare trees, roots): each branch a lumpy tube along a randomly bent spine.
import * as THREE from 'three/webgpu';
import { type TubeOpts, tubeGeo } from './tube.ts';
import type { Vec3 } from './types.ts';

/** How a branch bends and splits. `r` calls happen in a fixed order, so a seed always gives the same tree. */
export interface BranchShape {
  /** Spine segments per branch. */
  readonly segs: number;
  /** Per-segment bend: horizontal / vertical jitter. */
  readonly bend: readonly [number, number];
  /** Branches at this depth have no children. */
  readonly maxDepth: number;
  /** Child count of a branch at `depth` (may use `r`). */
  children(depth: number): number;
  /** Children start between these fractions of the parent. */
  readonly at: readonly [number, number];
  /** Child direction jitter added to the parent's tip direction: horizontal / vertical. */
  readonly spread: readonly [number, number];
  /** Child length / parent length (may use `r`). */
  shorten(): number;
  /** Radius falls off as rad × (1 − t × taper) along a branch. */
  readonly taper: number;
  /** Start radius of a child at fraction t of its parent, as a fraction of the parent's radius. */
  childRad(t: number): number;
  /** Tube options of a branch at `depth`; null: no tube (its children still grow). */
  tube(depth: number): TubeOpts | null;
}

/** Tube geometries of a branching tree grown from `base` along `dir` (merge them). */
export function branchGeos(
  r: () => number,
  s: BranchShape,
  base: Vec3,
  dir: Vec3,
  len: number,
  rad: number,
): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const jit = (sx: number, sy: number, y0: number): THREE.Vector3 =>
    new THREE.Vector3((r() - 0.5) * sx, (r() + y0) * sy, (r() - 0.5) * sx);
  const grow = (from: THREE.Vector3, d: THREE.Vector3, len: number, rad: number, depth: number): void => {
    const pts = [from.clone()];
    let p = from.clone();
    for (let i = 1; i <= s.segs; i++) {
      d.add(jit(s.bend[0], s.bend[1], -0.5)).normalize();
      p = p.clone().addScaledVector(d, len / s.segs);
      pts.push(p);
    }
    const o = s.tube(depth);
    const spine = pts.map((v) => [v.x, v.y, v.z] as const);
    if (o) out.push(tubeGeo(spine, (t) => rad * (1 - t * s.taper), o));
    if (depth >= s.maxDepth) return;
    const c = new THREE.CatmullRomCurve3(pts);
    const k = s.children(depth);
    for (let i = 0; i < k; i++) {
      const t = s.at[0] + r() * (s.at[1] - s.at[0]);
      const nd = d
        .clone()
        .add(jit(s.spread[0], s.spread[1], 0))
        .normalize();
      grow(c.getPointAt(t), nd, len * s.shorten(), rad * s.childRad(t), depth + 1);
    }
  };
  grow(new THREE.Vector3(...base), new THREE.Vector3(...dir), len, rad, 0);
  return out;
}
