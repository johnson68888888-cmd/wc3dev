// One scene per visible site. Shared geometry stays in the asset cache across fog transitions.
import * as T from 'three/webgpu';
import type { WorkOrder } from '../ai/horde-industry-state.ts';
import { worksAt } from '../ai/horde-orders.ts';
import type { Building } from '../buildings/buildings.ts';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import { BRANCHES } from '../data/horde-industry.ts';
import { PACKED_FOR } from '../data/horde-sites.ts';
import { HOST, type HostType } from '../data/legion.ts';
import { LEAVE, WAKE } from '../data/rise.ts';
import { inView } from '../render/in-view.ts';
import { G } from '../sim/game-state.ts';
import { cellX, cellZ } from '../world/grid.ts';
import { hostAsset } from './assets.ts';
import { releaseAge, setStage } from './birth.ts';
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
  /** The stage of the running order, and when that order was struck off. */
  chamber?: ReturnType<typeof Ritual.mount> & {
    site: Building;
    serial: number;
    start: number;
    due: number;
    ended?: number;
  };
}
const sites = new WeakMap<T.Group, SiteView>();
function strikeStage(view: SiteView) {
  const { chamber } = view;
  if (!chamber) return;
  chamber.dispose();
  setStage(chamber.site, undefined);
  delete view.chamber;
}
function raise(b: Building, view: SiteView, prop: string, unit: HostType, order: WorkOrder) {
  const relic = prop ? hostAsset(prop) : undefined;
  const clips = hostAsset(`${unit.id}R`);
  const body = hostBody(unit.id);
  const pose = productionPose(b);
  if ((prop && !relic) || !clips || !body || !pose) return;
  const { serial, start, end: due } = order;
  const place = { x: cellX(pose.standCell), z: cellZ(pose.standCell) };
  const { id, height } = unit;
  const { animations } = clips;
  const set = {
    temple: view.obj,
    id,
    height,
    relic: relic?.scene,
    body,
    clips: animations,
    place,
    facing: Math.round(pose.facing / (Math.PI / 2)) * (Math.PI / 2),
  };
  view.chamber = Object.assign(ritual.mount(set), { site: b, serial, start, due });
  setStage(b, view.chamber);
}
function cultivate(b: Building, view: SiteView, prop: string, unit: HostType) {
  const job = worksAt(b.id);
  const order = job?.product === view.obj.name ? job : undefined;
  if (view.chamber && order && order.serial !== view.chamber.serial) strikeStage(view);
  if (!view.chamber && order) raise(b, view, prop, unit, order);
  const { chamber } = view;
  if (!chamber) return works.idle(view.obj, view.obj.name, G.time);
  const exit = releaseAge(b, chamber.serial);
  if (order || exit >= 0) chamber.ended = undefined;
  else chamber.ended ??= G.time;
  const gone = chamber.ended === undefined ? 0 : G.time - chamber.ended;
  if (gone < 0 || gone > LEAVE || exit > chamber.end || G.time < chamber.start) return strikeStage(view);
  const { start, due } = chamber;
  const age = G.time - start;
  const wake = WAKE + G.time - due;
  chamber.step({ t: G.time, age, share: age / (due - start), wake, exit, gone });
}
function step(b: Building, view: SiteView, dt: number) {
  if (view.fort) {
    view.fort.step(b, G.time, dt);
    return view.fort.submit();
  }
  if (view.motion) return view.motion.step(dt, siteRunning(b));
  if (b.host && HOST[b.host - 1].boss) {
    const rite = BRANCHES.find((r) => r.temple === view.obj.name);
    if (rite) return cultivate(b, view, rite.prop, HOST[b.host - 1]);
  }
  const order = worksAt(b.id);
  if (!order || order.retry) return works.idle(view.obj, view.obj.name, G.time);
  const elapsed = Math.max(0, G.time - order.start);
  works.factory(view.obj, view.obj.name, elapsed, Math.min(1, elapsed / (order.end - order.start)));
}
/** Reuse the last pose while the structure crumples, without firing or venting again. */
export function fallingSite(group: T.Group): void {
  sites.get(group)?.fort?.submit();
}
export function finishSites(): void {
  forts.finish();
}
export function hasSite(group: T.Group): boolean {
  return sites.has(group);
}
export function detachSite(group: T.Group): void {
  const view = sites.get(group);
  view?.motion?.dispose();
  if (view) strikeStage(view);
  view?.obj.removeFromParent();
  sites.delete(group);
}
function hasModel(id: string, b: Building) {
  return b.host || works.includes(id) || forts.includes(id);
}
export function showSite(b: Building, group: T.Group, dt: number): boolean {
  if (!BUILDING_ASSETS || !b.done) return false;
  const id = HOST[(b.host ?? 0) - 1]?.site ?? b.def.key;
  if (!hasModel(id, b)) return false;
  const visible = inView(b.x, b.z, b.def.w + 4);
  const current = sites.get(group);
  if (current) {
    if (visible) step(b, current, dt);
    else strikeStage(current);
    return false;
  }
  const view = build(id, b, group);
  if (view && visible) step(b, view, dt);
  return !!view;
}
function build(id: string, b: Building, group: T.Group): SiteView | undefined {
  const data = hostAsset(id);
  if (!data) return;
  const obj = data.scene.clone();
  obj.name = id;
  const motion = works.includes(id) ? works.mount(obj, id) : undefined;
  const fort = id !== 'D01' && forts.includes(id) ? forts.mount(obj, id) : undefined;
  if (!fort) {
    const facing = productionPose(b)?.facing ?? Math.PI / 2;
    obj.rotation.y = -Math.round(facing / (Math.PI / 2)) * (Math.PI / 2);
    if (!motion) fit(b, obj);
    else obj.scale.multiplyScalar(b.def.w / (PACKED_FOR[id] ?? b.def.w));
  }
  group.add(obj);
  const view = { obj, motion, fort };
  sites.set(group, view);
  return view;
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
