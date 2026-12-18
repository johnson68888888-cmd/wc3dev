// Cut the twin turrets and spire out of the existing Tripo assets once, before instancing.
import type { ModelPart } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { CITY_PARTS, CITY_WIDTH } from '../data/building-study.ts';
import { buildingGeometry, type DetailLevels } from './building-lod.ts';

type Mount = {
  x: number;
  z: number;
  radius: number;
  cut: number;
  scale: number;
  out: number;
  base: number;
  offset: number;
  single?: boolean;
  ceiling?: number;
};

function mount(source: THREE.BufferGeometry, vertices: number[], spec: Mount): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  for (const name of Object.keys(source.attributes)) {
    const attr = source.getAttribute(name);
    const buf = new THREE.BufferAttribute(new Float32Array(vertices.length * attr.itemSize), attr.itemSize);
    for (let i = 0; i < vertices.length; i++)
      for (let j = 0; j < attr.itemSize; j++) buf.setComponent(i, j, attr.getComponent(vertices[i], j));
    geo.setAttribute(name, buf);
  }
  const p = geo.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const side = spec.single ? 1 : Math.sign(p.getX(i));
    p.setXYZ(
      i,
      (p.getX(i) - side * spec.x) * spec.scale + side * spec.out,
      (p.getY(i) - spec.cut) * spec.scale + spec.base,
      (p.getZ(i) - spec.z) * spec.scale + spec.offset,
    );
  }
  return geo;
}
function cityScale(geo: THREE.BufferGeometry) {
  const k = CITY_WIDTH / 5;
  return geo.scale(k, k, k);
}

export function cityPart(
  key: 'cc2' | 'cc3',
  source: THREE.BufferGeometry,
  lod: DetailLevels,
): ReturnType<typeof buildingGeometry> {
  const spec = key === 'cc2' ? CITY_PARTS.towers : CITY_PARTS.crown;
  return upgradeSection(source, lod, spec, true);
}
export function upgradeSection(
  source: THREE.BufferGeometry,
  lod: DetailLevels,
  spec: Mount,
  city = false,
): ReturnType<typeof buildingGeometry> {
  const p = source.getAttribute('position');
  const selected = new Uint8Array(p.count);
  for (let i = 0; i < p.count; i++) {
    const dx = (spec.single ? p.getX(i) : Math.abs(p.getX(i))) - spec.x;
    const dz = p.getZ(i) - spec.z;
    if (
      p.getY(i) >= spec.cut &&
      p.getY(i) <= (spec.ceiling ?? Number.POSITIVE_INFINITY) &&
      Math.abs(dx) <= spec.radius &&
      Math.abs(dz) <= spec.radius
    )
      selected[i] = 1;
  }
  const vertices: number[] = [];
  const remap = new Int32Array(p.count).fill(-1);
  const cut = (ids: ArrayLike<number>) => {
    const kept: number[] = [];
    for (let i = 0; i < ids.length; i += 3) {
      if (!(selected[ids[i]] && selected[ids[i + 1]] && selected[ids[i + 2]])) continue;
      for (let j = i; j < i + 3; j++) {
        const v = ids[j];
        if (remap[v] < 0) remap[v] = vertices.push(v) - 1;
        kept.push(remap[v]);
      }
    }
    return Uint32Array.from(kept);
  };
  const high = cut(source.index?.array ?? []);
  const low = cut(lod.low);
  const shadow = cut(lod.shadow);
  const geo = mount(source, vertices, spec);
  if (city) cityScale(geo);
  geo.setIndex(new THREE.BufferAttribute(high, 1));
  return buildingGeometry(geo, { low, shadow });
}

// Share the complete command centre (including LOD, shadows and material) at every tier.
export function assembleCity(models: Map<string, ModelPart[]>): void {
  const base = models.get('cc');
  const towers = models.get('cc2');
  const crown = models.get('cc3');
  if (!base || !towers || !crown) throw Error('Incomplete command centre assets');
  const keep = [...base, ...towers];
  models.set('cc2', keep);
  models.set('cc3', [...keep, ...crown]);
}
