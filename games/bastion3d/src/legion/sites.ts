// One scene per visible site. Shared geometry stays in the asset cache across fog transitions.
import * as T from 'three/webgpu';
import { worksAt } from '../ai/horde-orders.ts';
import type { Building } from '../buildings/buildings.ts';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { BRANCHES } from '../data/horde-industry.ts';
import { HOST } from '../data/legion.ts';
import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';
import { hostAsset } from './assets.ts';
import { releaseAge } from './birth.ts';
import { hostBody } from './body.ts';
import type { default as Forts } from './forts.d.mts';
import forts from './forts.mjs';
import { productionPose } from './production.ts';
import type { default as Ritual } from './ritual.d.mts';
import ritual from './ritual.mjs';
import { siteRunning } from './site-state.ts';
import type { default as Works } from './works.d.mts';
import works from './works.mjs';

interface SiteView {
  obj: T.Object3D;
  fort?: ReturnType<typeof Forts.mount>;
  motion?: ReturnType<typeof Works.mount>;
  chamber?: ReturnType<typeof Ritual.mount>;
}
const sites = new WeakMap<T.Group, SiteView>();
function cultivate(b: Building, view: SiteView, prop: string, id: string) {
  const order = worksAt(b.id);
  const age = releaseAge(b, order?.serial);
  if (age < 0 && order?.product !== view.obj.name) {
    view.chamber?.dispose();
    delete view.chamber;
    return;
  }
  if (!view.chamber) {
    const relic = hostAsset(prop);
    const occupied = id === 'F02' || id === 'F08';
    const model = hostAsset(id);
    if (!relic || !model) return;
    const actor = occupied ? hostBody(id) : undefined;
    if (occupied && !actor) return;
    view.chamber = ritual.mount(view.obj, id, relic.scene, actor);
  }
  const progress = order && age < 0 ? Math.min(1, Math.max(0, (G.time - order.start) / (order.end - order.start))) : 1;
  view.chamber.step(G.time, progress, age);
}
function step(b: Building, view: SiteView, dt: number) {
  if (view.fort) return view.fort.step(b, G.time, dt);
  if (view.motion) return view.motion.step(dt, siteRunning(b));
  if (b.host && HOST[b.host - 1].boss) {
    const rite = BRANCHES.find((r) => r.temple === view.obj.name);
    if (rite) return cultivate(b, view, rite.prop, HOST[b.host - 1].id);
  }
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
  view?.chamber?.dispose();
  view?.fort?.dispose();
  view?.obj.removeFromParent();
  sites.delete(group);
}
function hasModel(id: string, b: Building) {
  return b.host || works.includes(id) || forts.includes(id);
}
export function showSite(b: Building, group: T.Group, dt: number): boolean {
  if (!BUILDING_ASSETS || !b.done) return false;
  const id = b.host ? HOST[b.host - 1].site : b.def.key;
  if (!hasModel(id, b)) return false;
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
  const fort = forts.includes(id) ? forts.mount(obj, id) : undefined;
  if (!fort) {
    const facing = productionPose(b)?.facing ?? Math.PI / 2;
    obj.rotation.y = -Math.round(facing / (Math.PI / 2)) * (Math.PI / 2);
    if (!motion) fit(b, obj);
  }
  group.add(obj);
  const view = { obj, motion, fort };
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
