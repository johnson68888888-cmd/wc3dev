// Keep each replacement inside the original solid footprint, with the base on the terrain.
import * as T from 'three/webgpu';
import type { Building } from '../buildings/buildings.ts';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { HOST } from '../data/legion.ts';
import { hostAsset } from './assets.ts';

const sites = new WeakMap<T.Group, T.Object3D>();
export function hasSite(group: T.Group): boolean {
  return sites.has(group);
}
export function detachSite(group: T.Group): void {
  sites.get(group)?.removeFromParent();
  sites.delete(group);
}
export function showSite(b: Building, group: T.Group): boolean {
  if (!BUILDING_ASSETS || !b.host || !b.done || sites.has(group)) return false;
  const data = hostAsset(HOST[b.host - 1].site);
  if (!data) return false;
  const obj = data.scene.clone();
  obj.rotation.y = -Math.PI / 2;
  const bounds = new T.Box3().setFromObject(obj, true);
  const size = bounds.getSize(new T.Vector3());
  const k = Math.min(b.def.w / size.x, (b.def.depth ?? b.def.w) / size.z);
  obj.scale.multiplyScalar(k);
  obj.position.set(
    (-k * (bounds.min.x + bounds.max.x)) / 2,
    -k * bounds.min.y,
    (-k * (bounds.min.z + bounds.max.z)) / 2,
  );
  group.add(obj);
  sites.set(group, obj);
  return true;
}
