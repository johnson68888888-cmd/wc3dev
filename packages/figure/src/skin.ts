// Joint blending for figures: each vertex near a joint also follows the neighbouring part (attribute aPart2 = part,
// weight), so elbows, knees, shoulders, hips and the neck bend as one surface; then the rest pose maps to a build.
import { smoothNormals, type Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { BONES, type FigureRig } from './build.ts';
import { FIG_PIV, PART, SKIN } from './rig.ts';

/** A joint: child part, parent part, pivot index, blend half-width along the bone and lateral reach (m). */
interface Joint {
  child: number;
  parent: number;
  piv: number;
  half: number;
  reach: number;
}

const J = (child: number, parent: number, piv: number, half: number, reach: number): Joint => ({
  child,
  parent,
  piv,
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
  /** how far skirts, coats and tassets (torso part, below the hips) follow the thigh on their side at the hem */
  drape?: number;
  /** joint pivots of the geometry's rest pose (default FIG_PIV; an imported model's fitted pivots) */
  piv?: readonly Vec3[];
}

/** Drape: depth below the hip pivot (m) where a hanging torso vertex follows its thigh fully (times `drape`). */
const DRAPE_DEPTH = 0.3;

/** Share of the drape kept behind the hips: a thigh swinging back would push the skirt through the cape. */
const DRAPE_BACK = 0.35;

/** Skirt / coat / tasset vertex of the torso below hip pivot `hip`: [thigh on its side, weight] (0: none). */
function drapeOf(hip: Vec3, x: number, y: number, z: number, k: number, out: [number, number]): void {
  out[0] = x > 0 ? PART.legL : PART.legR;
  const side = smooth(0, Math.abs(hip[0]) * 1.5, Math.abs(x));
  const back = DRAPE_BACK + (1 - DRAPE_BACK) * smooth(-0.08, 0.02, z);
  out[1] = k * smooth(0, DRAPE_DEPTH, hip[1] - y) * side * back;
}

/** Weight with which a vertex at (x, y, z) of `part` follows the other side of joint `j` (0 when not near it). */
function jointWeight(j: Joint, at: Vec3, part: number, x: number, y: number, z: number): number {
  const dx = x - at[0];
  const dy = y - at[1];
  const dz = z - at[2];
  const d = BONES[j.child].dir;
  const s = dx * d[0] + dy * d[1] + dz * d[2];
  const lateral = 1 - smooth(j.reach * 0.6, j.reach, Math.hypot(dx, dy, dz));
  const intoChild = smooth(-j.half, j.half, s);
  return lateral * (part === j.child ? 1 - intoChild : intoChild);
}

/** The strongest joint blend of a vertex of `part`: [other part, weight] (weight 0: rigid). */
function strongest(piv: readonly Vec3[], part: number, x: number, y: number, z: number, out: [number, number]): void {
  out[0] = part;
  out[1] = 0;
  for (const j of JOINTS) {
    if (j.child !== part && j.parent !== part) continue;
    const w = jointWeight(j, piv[j.piv], part, x, y, z);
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
  const drape = o.drape ?? 0.8;
  const piv = o.piv ?? FIG_PIV;
  const b: [number, number] = [0, 0];
  const d: [number, number] = [0, 0];
  for (let i = 0; i < pos.count; i++) {
    const p = part.getX(i);
    strongest(piv, p, pos.getX(i), pos.getY(i), pos.getZ(i), b);
    if (skin.getX(i) === SKIN.metal) b[1] *= plate;
    if (p === PART.torso) drapeOf(piv[4], pos.getX(i), pos.getY(i), pos.getZ(i), drape, d);
    const hang = p === PART.torso && d[1] > b[1];
    out[i * 2] = hang ? d[0] : b[0];
    out[i * 2 + 1] = hang ? d[1] : b[1];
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
