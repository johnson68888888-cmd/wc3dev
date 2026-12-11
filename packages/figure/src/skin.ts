// Joint blending for figures: each vertex near a joint also follows the neighbouring part (attribute aPart2 = part,
// weight), so elbows, knees, shoulders, hips and the neck bend as one surface; then the rest pose maps to a build.
import { smoothNormals } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { BONES, type FigureRig } from './build.ts';
import { FIG_PIV, PART, SKIN } from './rig.ts';

/** A joint: child part, parent part, standard position, blend half-width along the bone and lateral reach (m). */
interface Joint {
  child: number;
  parent: number;
  at: readonly [number, number, number];
  half: number;
  reach: number;
}

const J = (child: number, parent: number, piv: number, half: number, reach: number): Joint => ({
  child,
  parent,
  at: FIG_PIV[piv],
  half,
  reach,
});
/** Joints that blend: neck, shoulders, elbows, hips (thigh tops follow the pelvis a little) and knees. */
const JOINTS: readonly Joint[] = [
  J(PART.head, PART.torso, 1, 0.045, 0.13),
  J(PART.armL, PART.torso, 2, 0.06, 0.15),
  J(PART.armR, PART.torso, 3, 0.06, 0.15),
  J(PART.forearmL, PART.armL, 6, 0.05, 0.12),
  J(PART.forearmR, PART.armR, 7, 0.05, 0.12),
  J(PART.legL, PART.torso, 4, 0.06, 0.15),
  J(PART.legR, PART.torso, 5, 0.06, 0.15),
  J(PART.shinL, PART.legL, 8, 0.05, 0.13),
  J(PART.shinR, PART.legR, 9, 0.05, 0.13),
];

const smooth = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

export interface BlendOpts {
  /** weight factor of plate (SKIN.metal): armour stays mostly rigid while the cloth and skin under it bend */
  plate?: number;
}

/** Weight with which a vertex at (x, y, z) of `part` follows the other side of joint `j` (0 when not near it). */
function jointWeight(j: Joint, part: number, x: number, y: number, z: number): number {
  const dx = x - j.at[0];
  const dy = y - j.at[1];
  const dz = z - j.at[2];
  const d = BONES[j.child].dir;
  const s = dx * d[0] + dy * d[1] + dz * d[2];
  const lateral = 1 - smooth(j.reach * 0.6, j.reach, Math.hypot(dx, dy, dz));
  const intoChild = smooth(-j.half, j.half, s);
  return lateral * (part === j.child ? 1 - intoChild : intoChild);
}

/** The strongest joint blend of a vertex of `part`: [other part, weight] (weight 0: rigid). */
function strongest(part: number, x: number, y: number, z: number, out: [number, number]): void {
  out[0] = part;
  out[1] = 0;
  for (const j of JOINTS) {
    if (j.child !== part && j.parent !== part) continue;
    const w = jointWeight(j, part, x, y, z);
    if (w <= out[1]) continue;
    out[0] = j.child === part ? j.parent : j.child;
    out[1] = w;
  }
}

/** Adds `aPart2` (vec2: second part, its weight) to a figure geometry tagged with `aPart` / `aSkin`. */
export function blendJoints(geo: THREE.BufferGeometry, o: BlendOpts = {}): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const part = geo.getAttribute('aPart');
  const skin = geo.getAttribute('aSkin');
  const out = new Float32Array(pos.count * 2);
  const plate = o.plate ?? 0.25;
  const b: [number, number] = [0, 0];
  for (let i = 0; i < pos.count; i++) {
    strongest(part.getX(i), pos.getX(i), pos.getY(i), pos.getZ(i), b);
    out[i * 2] = b[0];
    out[i * 2 + 1] = skin.getX(i) === SKIN.metal ? b[1] * plate : b[1];
  }
  geo.setAttribute('aPart2', new THREE.BufferAttribute(out, 2));
  return geo;
}

/** Moves a blended figure geometry's rest pose to `rig`'s build (each vertex blends its two parts' maps). */
export function buildFigure(geo: THREE.BufferGeometry, rig: FigureRig): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  const part = geo.getAttribute('aPart');
  const p2 = geo.getAttribute('aPart2');
  for (let i = 0; i < pos.count; i++) {
    const p: [number, number, number] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const a = rig.map(part.getX(i), p);
    const w = p2.getY(i);
    const b = w > 0 ? rig.map(p2.getX(i), p) : a;
    pos.setXYZ(i, a[0] + (b[0] - a[0]) * w, a[1] + (b[1] - a[1]) * w, a[2] + (b[2] - a[2]) * w);
  }
  smoothNormals(geo);
  geo.computeBoundingSphere();
  return geo;
}
