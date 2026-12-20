// Make the rock shell follow the generated cliff surface while leaving the terrain and pathing unchanged.
import { clamp, lerp, smooth } from '@wc3dev/core';
import { type Box3, type Group, Matrix4, Mesh, Vector3 } from 'three/webgpu';
import type { CliffContact, CliffPlacement } from './canyon-cliff.ts';

const COLUMNS = 13;
const COVER = 0.12;

/** Push the two ends into the ridge instead of leaving exposed cut faces. */
export const cliffEndRecess = (across: number): number => 1.2 * smooth(0.57, 1, Math.abs(across));

/** World-space cross section of the shell's center, relative to the generated cliff cell center. */
export const cliffProfileZ = (foot: number, lip: number, height: number): number =>
  lerp(foot, lip, clamp(height, 0, 1)) + COVER;

function columnHeights(root: Group, bounds: Box3, size: Vector3): number[] {
  const tops = Array<number>(COLUMNS).fill(0);
  const v = new Vector3();
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    const pos = obj.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      const c = Math.round(clamp((v.z - bounds.min.z) / size.z, 0, 1) * (COLUMNS - 1));
      tops[c] = Math.max(tops[c], (v.y - bounds.min.y) / size.y);
    }
  });
  // Widen each sample slightly so a single low pocket does not stretch rock into a spike.
  return tops.map((t, c) => Math.max(t, tops[c - 1] ?? 0, tops[c + 1] ?? 0, 0.55));
}

function profileAt(profile: readonly CliffContact[], across: number): CliffContact {
  const c = across * (profile.length - 1);
  const i = Math.floor(c);
  const a = profile[i];
  const b = profile[Math.min(i + 1, profile.length - 1)];
  return { foot: lerp(a.foot, b.foot, c - i), lip: lerp(a.lip, b.lip, c - i) };
}

function shapeVertex(p: Vector3, box: Box3, size: Vector3, tops: readonly number[], face: CliffPlacement): void {
  const across = clamp((p.z - box.min.z) / size.z, 0, 1);
  const c = across * (COLUMNS - 1);
  const i = Math.floor(c);
  const top = lerp(tops[i], tops[Math.min(i + 1, COLUMNS - 1)], c - i);
  const height = clamp((p.y - box.min.y) / (size.y * top), 0, 1);
  const recess = cliffEndRecess(across * 2 - 1);
  const { foot, lip } = profileAt(face.profile, across);
  const slope = cliffProfileZ(foot, lip, height);
  // Local +x becomes world -z after the quarter turn. Match the foot and lip by shearing the shell.
  p.x = lerp(box.min.x + size.x * 0.5, p.x, 0.5) + size.x * (recess - slope / face.depth);
  p.y = box.min.y + size.y * (height - 0.6 * recess);
}

/** Fits a detached asset exactly once; the authored bounds remain the scale reference. */
export function fitCliffSurface(root: Group, bounds: Box3, face: CliffPlacement): void {
  const size = bounds.getSize(new Vector3());
  const point = new Vector3();
  const inverse = new Matrix4();
  root.updateMatrixWorld(true);
  const tops = columnHeights(root, bounds, size);
  root.traverse((obj) => {
    if (!(obj instanceof Mesh)) return;
    const geo = obj.geometry.clone();
    const pos = geo.getAttribute('position');
    inverse.copy(obj.matrixWorld).invert();
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i).applyMatrix4(obj.matrixWorld);
      shapeVertex(point, bounds, size, tops, face);
      point.applyMatrix4(inverse);
      pos.setXYZ(i, point.x, point.y, point.z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    obj.geometry = geo;
  });
}
