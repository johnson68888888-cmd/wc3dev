// Imported humanoid -> figure: fits joints (import-fit.ts), tags each vertex with its nearest bone's part (cape:
// cloth behind the back), turns A- / T-pose arms down to the rig's rest pose, mounts a separate weapon in the right
// hand (blade down, edge forward), then blends joints, so the pose tables of procedural heroes animate it.
import type { Vec3 } from '@wc3dev/procgeo';
import * as THREE from 'three/webgpu';
import { capePivOf, fitHumanoid, gripOf, type HumanoidFit, normaliseHumanoid } from './import-fit.ts';
import { mountWeapon } from './import-weapon.ts';
import { JOINT, PART } from './rig.ts';
import { blendJoints } from './skin.ts';

export interface ImportOpts {
  /** height to scale the model to (m) */
  h: number;
  /** 1 for vertices of a separate weapon mesh (mounted in the right hand as PART.weapon) */
  weapon?: Uint8Array;
}

/** An imported model ready for `crowdPosition(piv, pose, { blend: true })`. */
export interface ImportedFigure {
  geo: THREE.BufferGeometry;
  /** rig pivots (FIG_PIV order, 11 = cape) of the rest pose */
  piv: Vec3[];
  fit: HumanoidFit;
}

type Seg = { part: number; a: Vec3; b: Vec3; r: number };

function segDist(p: Vec3, s: Seg): number {
  const ab: Vec3 = [s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]];
  const ap: Vec3 = [p[0] - s.a[0], p[1] - s.a[1], p[2] - s.a[2]];
  const ll = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2];
  const t = Math.min(1, Math.max(0, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / ll));
  return Math.hypot(ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t) / s.r;
}

/** The fitted skeleton as capsules (radius as a share of the height): one per rig part. */
function bones(f: HumanoidFit): Seg[] {
  const h = f.h;
  const s: Seg[] = [
    { part: PART.torso, a: [0, f.hip[0][1] - h * 0.03, 0], b: f.neck, r: h * 0.11 },
    { part: PART.head, a: f.neck, b: [0, h, 0], r: h * 0.07 },
  ];
  for (const k of [0, 1] as const) {
    const L = k === 0;
    s.push({ part: L ? PART.armL : PART.armR, a: f.sh[k], b: f.el[k], r: h * 0.045 });
    s.push({ part: L ? PART.forearmL : PART.forearmR, a: f.el[k], b: f.hand[k], r: h * 0.04 });
    s.push({ part: L ? PART.legL : PART.legR, a: f.hip[k], b: f.knee[k], r: h * 0.06 });
    s.push({ part: L ? PART.shinL : PART.shinR, a: f.knee[k], b: [f.knee[k][0], 0, 0], r: h * 0.05 });
  }
  return s;
}

/** Part of the vertex at p: nearest capsule; cloth hanging behind the back that no limb claims is the cape. */
function partAt(p: Vec3, segs: readonly Seg[], f: HumanoidFit): number {
  let best: number = PART.torso;
  let bd = Number.POSITIVE_INFINITY;
  for (const s of segs) {
    const d = segDist(p, s);
    if (d < bd) {
      bd = d;
      best = s.part;
    }
  }
  const behind = p[2] < -f.h * 0.075 && p[1] > f.h * 0.15 && p[1] < f.sh[0][1];
  if (behind && bd > 0.9) return PART.cape;
  return best === PART.torso && p[1] > f.neck[1] ? PART.head : best;
}

/** Rotation taking unit vector a onto unit vector b, scaled by w (0..1). */
function turn(a: Vec3, b: Vec3, w: number): THREE.Quaternion {
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(...a), new THREE.Vector3(...b));
  return new THREE.Quaternion().slerp(q, w);
}

const unit = (v: Vec3): Vec3 => {
  const l = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / l, v[1] / l, v[2] / l];
};
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/** Turns side k's arm about the shoulder to hang like the rig's rest arm; the turn fades in across the shoulder. */
function lowerArm(geo: THREE.BufferGeometry, part: Uint8Array, f: HumanoidFit, k: 0 | 1): void {
  const sx = k === 0 ? 1 : -1;
  const sh = f.sh[k];
  const cur = unit(sub(f.hand[k], sh));
  const rest = unit(sub(JOINT.hand(sx), JOINT.sh(sx)));
  const pos = geo.getAttribute('position');
  const nrm = geo.getAttribute('normal');
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  const arm = new Set<number>(k === 0 ? [PART.armL, PART.forearmL] : [PART.armR, PART.forearmR]);
  for (let i = 0; i < pos.count; i++) {
    if (pos.getX(i) * sx < Math.abs(sh[0]) * 0.5 || !(arm.has(part[i]) || part[i] === PART.torso)) continue;
    v.set(pos.getX(i) - sh[0], pos.getY(i) - sh[1], pos.getZ(i) - sh[2]);
    const s = v.x * cur[0] + v.y * cur[1] + v.z * cur[2];
    const w = Math.min(1, Math.max(0, (s + f.h * 0.02) / (f.h * 0.06)));
    if (w <= 0) continue;
    const q = turn(cur, rest, arm.has(part[i]) ? w : w * 0.5);
    v.applyQuaternion(q);
    pos.setXYZ(i, v.x + sh[0], v.y + sh[1], v.z + sh[2]);
    if (nrm) nrm.setXYZ(i, ...n.fromBufferAttribute(nrm, i).applyQuaternion(q).toArray());
  }
  const q = turn(cur, rest, 1);
  const moved = (j: Vec3): Vec3 => {
    const r = new THREE.Vector3(...sub(j, sh)).applyQuaternion(q);
    return [r.x + sh[0], r.y + sh[1], r.z + sh[2]];
  };
  f.el[k] = moved(f.el[k]);
  f.hand[k] = moved(f.hand[k]);
}

/** Adds the figure attributes (aPart, aSkin cloth, white colour) a hero material reads. */
function tagFigure(geo: THREE.BufferGeometry, part: Uint8Array): void {
  const n = part.length;
  geo.setAttribute('aPart', new THREE.BufferAttribute(Float32Array.from(part), 1));
  geo.setAttribute('aSkin', new THREE.BufferAttribute(new Float32Array(n), 1));
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
}

/** Turns an imported humanoid mesh (any scale, facing +Z, feet down) into a blended, posable figure in place. */
export function importFigure(geo: THREE.BufferGeometry, o: ImportOpts): ImportedFigure {
  normaliseHumanoid(geo, o.h, o.weapon);
  const pos = geo.getAttribute('position');
  const body = fitHumanoid(geo, o.h, o.weapon);
  const segs = bones(body);
  const part = new Uint8Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    part[i] = o.weapon?.[i] ? PART.weapon : partAt([pos.getX(i), pos.getY(i), pos.getZ(i)], segs, body);
  }
  lowerArm(geo, part, body, 0);
  lowerArm(geo, part, body, 1);
  const grip = gripOf(body, 1);
  if (o.weapon) mountWeapon(geo, o.weapon, grip);
  const piv: Vec3[] = [
    body.pelvis,
    body.neck,
    body.sh[0],
    body.sh[1],
    body.hip[0],
    body.hip[1],
    body.el[0],
    body.el[1],
    body.knee[0],
    body.knee[1],
    grip,
    capePivOf(o.h),
  ];
  tagFigure(geo, part);
  blendJoints(geo, { piv });
  if (!geo.hasAttribute('normal')) geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return { geo, piv, fit: body };
}
