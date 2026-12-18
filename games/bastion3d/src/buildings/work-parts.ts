// Separate the ore wagon and the recessed portcullis from their Tripo meshes, retaining both LODs and shadows.
import type { ModelPart } from '@wc3dev/render';
import type { BufferGeometry } from 'three/webgpu';
import { buildingGeometry, type DetailLevels } from './building-lod.ts';

// Keep the mill's hub and timber bed, recess the half-blade's teeth inside the rotating disk.
export function seatSaw(g: BufferGeometry): void {
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + 0.09;
    const y = p.getY(i) - 0.415;
    const z = p.getZ(i);
    if (z < 0.21 || z > 0.335 || y < 0 || Math.hypot(x, y) > 0.542) continue;
    p.setXYZ(i, x * 0.72 - 0.09, y * 0.72 + 0.415, z);
  }
}
function cart(x: number, y: number, z: number) {
  const t = x + 0.04 - 0.18 * (z - 1.38);
  return Math.abs(t) < 0.321 && y > 0.027 && y < 0.72 && z > 0.86 && z < 1.72;
}
function door(x: number, y: number, z: number) {
  return Math.abs(x + 0.04) < 0.48 && y > 0 && y < 1.13 && z > 0.18 && z < 0.32;
}
export function separateWork(
  model: string,
  g: BufferGeometry,
  lod: DetailLevels,
  mat: ModelPart['mat'],
  models: Map<string, ModelPart[]>,
): ReturnType<typeof buildingGeometry> {
  const wagon = model === 'mine';
  const inside = wagon ? cart : door;
  const p = g.getAttribute('position');
  function split(ids: ArrayLike<number>) {
    const fixed: number[] = [];
    const moving: number[] = [];
    for (let i = 0; i < ids.length; i += 3) {
      const a = ids[i];
      const b = ids[i + 1];
      const c = ids[i + 2];
      const mid = (j: number) => (p.getComponent(a, j) + p.getComponent(b, j) + p.getComponent(c, j)) / 3;
      if (inside(mid(0), mid(1), mid(2))) moving.push(a, b, c);
      else fixed.push(a, b, c);
    }
    return { fixed: Uint32Array.from(fixed), moving: Uint32Array.from(moving) };
  }
  const hi = split(g.index?.array ?? []);
  const lo = split(lod.low);
  const shadow = split(lod.shadow);
  const piece = g.clone().setIndex(Array.from(hi.moving));
  if (!wagon) piece.translate(0, 0, 0.57);
  const part = buildingGeometry(piece, { low: lo.moving, shadow: shadow.moving });
  models.set(wagon ? 'oreCart' : 'portcullis', [{ ...part, mat }]);
  if (!wagon) {
    // Back the door with an unlit recess so it opens onto the interior even from an oblique camera.
    const ao = g.getAttribute('color');
    for (const i of hi.moving) ao.setXYZ(i, 0.015, 0.015, 0.015);
    return buildingGeometry(g, lod);
  }
  return buildingGeometry(g.setIndex(Array.from(hi.fixed)), { low: lo.fixed, shadow: shadow.fixed });
}
