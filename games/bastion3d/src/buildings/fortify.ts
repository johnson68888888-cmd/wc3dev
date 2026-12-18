// Reuse the Tripo keep and the citadel's central spire, with the same geometry in game and in the lab.
import type { ModelPart } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { CITY_WIDTH, UPPER_KEEP } from '../data/building-study.ts';
import { buildingGeometry, reducedIndices } from './building-lod.ts';

function spire(source: THREE.BufferGeometry, indices: ArrayLike<number>): Uint32Array {
  const p = source.getAttribute('position');
  const { cut, radius } = UPPER_KEEP.crown;
  const ids: number[] = [];
  const inside = (i: number) => p.getY(i) > cut && Math.abs(p.getX(i)) < radius && Math.abs(p.getZ(i)) < radius;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    if (inside(a) || inside(b) || inside(c)) ids.push(a, b, c);
  }
  return Uint32Array.from(ids);
}

export function fortify(models: Map<string, ModelPart[]>): void {
  const keep = models.get('cc')?.[0];
  const citadel = models.get('cc3')?.[0];
  if (!keep?.shadow || !citadel?.shadow) return;
  for (const key of ['cc2', 'cc3'] as const) {
    const { width, base, z } = UPPER_KEEP[key];
    const scale = width / CITY_WIDTH;
    const geo = keep.geo.clone().scale(scale, scale, scale).rotateY(Math.PI).translate(0, base, z);
    const low = reducedIndices(keep.geo);
    const shadow = Uint32Array.from(keep.shadow.index?.array ?? []);

    models.get(key)?.push({ ...buildingGeometry(geo, { low, shadow }), mat: keep.mat });
  }
  const { scale, lift } = UPPER_KEEP.crown;
  const src = citadel.geo;
  const top = src.clone().scale(scale, scale, scale).translate(0, lift, UPPER_KEEP.cc3.z);
  top.setIndex(new THREE.BufferAttribute(spire(src, src.index?.array ?? []), 1));
  const low = spire(src, reducedIndices(src));
  const shadow = spire(src, citadel.shadow.index?.array ?? []);
  models.get('cc3')?.push({ ...buildingGeometry(top, { low, shadow }), mat: citadel.mat });
}
