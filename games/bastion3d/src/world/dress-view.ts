// Draws what dresses the domains (scenario/domain-dress.ts): one batch per kind, fine near the eye, coarse beyond and
// in the shadows.
import { InstanceCells, SHADOW_LAYER } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { DRESS_LOOK, DRESS_ROOM } from '../data/domain-dress.ts';
import { dressModel } from '../render/dress-models.ts';
import { DRESSED, type Dressed } from '../scenario/domain-dress.ts';
import { groundY } from './heights.ts';

const at = new THREE.Object3D();
function stand({ x, z, turn, size }: Dressed): THREE.Matrix4 {
  at.position.set(x, groundY(x, z) - DRESS_ROOM.sink * size, z);
  at.rotation.set(0, turn, 0);
  at.scale.setScalar(size);
  at.updateMatrix();
  return at.matrix.clone();
}
/** Batches for the picture and those for the shadows only. */
export function dressCells(): { seen: InstanceCells[]; cast: InstanceCells[] } {
  const out = { seen: [] as InstanceCells[], cast: [] as InstanceCells[] };
  const { fine, last, cell } = DRESS_LOOK;
  for (const [what, list] of Map.groupBy(DRESSED, (d) => d.what)) {
    const model = dressModel(what);
    if (!model) continue;
    const { near, far, mat } = model;
    const m = list.map(stand);
    const none = { parts: [], until: Number.POSITIVE_INFINITY };
    const coarse = { parts: [{ geo: far, mat }], until: last };
    const seen = [{ parts: [{ geo: near, mat }], until: fine }, coarse, none];
    out.seen.push(new InstanceCells(seen, m, null, { size: cell, receiveShadow: true }));
    const cast = [{ ...coarse, until: fine * 2, castShadow: true }, none];
    out.cast.push(new InstanceCells(cast, m, null, { size: cell, layer: SHADOW_LAYER }));
  }
  return out;
}
