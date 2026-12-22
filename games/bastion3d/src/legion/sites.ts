// One scene per visible site. Shared geometry stays in the asset cache across fog transitions.
import * as T from 'three/webgpu';
import { worksAt } from '../ai/horde-orders.ts';
import type { Building } from '../buildings/buildings.ts';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { HOST } from '../data/legion.ts';
import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';
import { hostAsset } from './assets.ts';
import { productionPose } from './production.ts';
import { siteRunning } from './site-state.ts';
import type { default as Works } from './works.d.mts';
import works from './works.mjs';

interface SiteView {
  obj: T.Object3D;
  motion?: ReturnType<typeof Works.mount>;
}
const sites = new WeakMap<T.Group, SiteView>();
function step(b: Building, view: SiteView, dt: number) {
  if (view.motion) return view.motion.step(dt, siteRunning(b));
  const order = worksAt(b.id);
  if (!order || order.retry) return;
  const elapsed = Math.max(0, G.time - order.start);
  works.factory(view.obj, view.obj.name, elapsed, Math.min(1, elapsed / (order.end - order.start)));
}
export function hasSite(group: T.Group): boolean {
  return sites.has(group);
}
export function detachSite(group: T.Group): void {
  const view = sites.get(group);
  view?.motion?.dispose();
  view?.obj.removeFromParent();
  sites.delete(group);
}
export function showSite(b: Building, group: T.Group, dt: number): boolean {
  if (!BUILDING_ASSETS || !b.done) return false;
  const id = b.host ? HOST[b.host - 1].site : b.def.key;
  if (!b.host && !works.includes(id)) return false;
  const visible = inView(b.x, b.z, b.def.w + 4);
  const current = sites.get(group);
  if (current) {
    if (visible) step(b, current, dt);
    return false;
  }
  const data = hostAsset(id);
  if (!data) return false;
  const obj = data.scene.clone();
  obj.name = id;
  const motion = works.includes(id) ? works.mount(obj, id) : undefined;
  const facing = productionPose(b)?.facing ?? Math.PI / 2;
  obj.rotation.y = -Math.round(facing / (Math.PI / 2)) * (Math.PI / 2);
  if (!motion) fit(b, obj);
  group.add(obj);
  const view = { obj, motion };
  sites.set(group, view);
  if (visible) step(b, view, dt);
  return true;
}
function fit(b: Building, obj: T.Object3D) {
  const bounds = new T.Box3().setFromObject(obj, true);
  const size = bounds.getSize(new T.Vector3());
  const k = Math.min(b.def.w / size.x, (b.def.depth ?? b.def.w) / size.z);
  obj.scale.multiplyScalar(k);
  obj.position.set(
    (-k * (bounds.min.x + bounds.max.x)) / 2,
    -k * bounds.min.y,
    (-k * (bounds.min.z + bounds.max.z)) / 2,
  );
}
