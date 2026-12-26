// Landmark models, names and zone tints for authored and random maps.

import { ModelInstances, type ModelSlot, SHADOW_LAYER } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { modelParts, modelTop } from '../buildings/building-models.ts';
import { cartTravel } from '../buildings/work-state.ts';
import { clearFieldHalls, fieldBuilding } from '../caldera/field-view.ts';
import { BEACON_FIRE, CAMPFIRE } from '../data/building-flow.ts';
import { LANDMARK_FINISH } from '../data/building-study.ts';
import { type FrontierSite, frontierSite } from '../data/frontier.ts';
import { isHallSite } from '../data/hall-posts.ts';
import { MAP_LOOK, MAP_SITE, type MapLayer } from '../data/map-layer.ts';
import { CAMP_LOOK } from '../data/view.ts';
import { addFlame, type Flame, removeFlame } from '../fire/flames.ts';
import { camera, scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { LAYOUT } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { explored } from '../world/vision.ts';
import { campView } from '../zombies/camp-view.ts';
import { LAYER, siteName } from './layer-gen.ts';
import { siteInk } from './site-ink.ts';
import { siteKnown } from './site-known.ts';
import { SiteLabel } from './site-label.ts';
import { clearGroundProps, siteGroundProps, updateTufts } from './site-props.ts';
import { zoneTexUpdate } from './zone-tex.ts';

const L = MAP_LOOK.label;
// Warm the lettering pipeline even before founding, when a random map has no sites.
const sample = new SiteLabel(MAP_SITE.mine.name);
scene.add(sample);
// Attach all variants before warmUp. A close camera can reveal an off-screen map objective mid-battle.
const catalog = new Map(
  [...Object.keys(LANDMARK_FINISH), 'brazier', 'oreCart'].map((key) => [key, modelParts(key)] as const),
);
const models = new ModelInstances(catalog, { capacity: CAMP_LOOK.capacity, shadowLayer: SHADOW_LAYER, tint: true });
scene.add(models.group);
const root = new THREE.Group();
scene.add(root);

interface Shown {
  collected?: boolean;
  flame?: Flame;
  slot?: ModelSlot;
  vortex?: THREE.Object3D;
  cart?: THREE.Object3D;
  field?: THREE.Group;
  label: SiteLabel;
  top: number;
  cache: boolean;
  wagon?: { slot: ModelSlot; pose: THREE.Matrix4; z: number };
}
let shown: Shown[] = [];
let builtVer = -1;
let builtDoc: MapLayer | null = null;

function fireMount(d: MapLayer['sites'][number]) {
  return d.appearance === 'campfire' ? CAMPFIRE : d.kind === 'beacon' ? BEACON_FIRE : undefined;
}
function appearance(d: MapLayer['sites'][number]) {
  if (d.appearance === 'campfire') return 'brazier';
  return d.appearance ?? (d.kind === 'tower' ? 'ruin' : d.kind);
}
function addField(k: number, type: FrontierSite, y: number): void {
  const p = LAYER.sites[k];
  const field = fieldBuilding(k, type, p.x, y, p.z, ((LAYER.doc?.sites[k].turn ?? 0) * Math.PI) / 2);
  const label = new SiteLabel(siteName(k));
  const top =
    new THREE.Box3().setFromObject(field).max.y + (type === 'mercenary-hall' || type === 'lost-fort' ? 1.15 : 0.45);
  root.add(label, field);
  shown.push({
    label,
    top,
    cache: LAYER.doc?.sites[k].kind === 'cache',
    field,
    vortex: field.getObjectByName('Vortex'),
    cart: field.getObjectByName('cart'),
  });
}
/** Height of the top of landmark k as drawn, m; its lettering stands there. */
export const siteTop = (k: number): number => shown[k]?.top ?? 0;
/** Drops the old landmarks and places the current map's. */
function rebuild(): void {
  builtVer = LAYOUT.mapVer;
  builtDoc = LAYER.doc;
  for (const s of shown) {
    if (s.flame) removeFlame(s.flame);
    if (s.wagon) models.remove(s.wagon.slot);
    if (s.slot !== undefined) models.remove(s.slot);
    s.label.geometry.dispose();
  }
  clearGroundProps(models);
  root.clear();
  shown = [];
  const doc = LAYER.doc;
  doc?.sites.forEach((d, k) => {
    const p = LAYER.sites[k];
    const y = groundY(p.x, p.z);
    const type = frontierSite(d);
    if (type) {
      addField(k, type, y);
      return;
    }
    const key = appearance(d);
    const slot = models.add(key);
    const pose = new THREE.Matrix4().setPosition(p.x, y, p.z);
    models.set(slot, pose);
    siteGroundProps(models, d.kind, pose);
    const label = new SiteLabel(siteName(k));
    label.position.set(p.x, y, p.z);
    root.add(label);
    const mount = fireMount(d);
    const flame = mount ? addFlame(root, p.x, y + mount.height, p.z, mount.size) : undefined;
    if (flame && mount) flame.spread = mount.spread;
    const top = y + Math.max(modelTop(key), mount ? mount.height + L.flame : 0);
    const wagon = key === 'mine' ? { slot: models.add('oreCart'), pose, z: p.z } : undefined;
    shown.push({ slot, label, top, cache: d.kind === 'cache', flame, wagon });
  });
}

function displayField(s: Shown, k: number): void {
  if (s.field && !isHallSite(LAYER.doc?.sites[k].appearance)) {
    const point = LAYER.sites[k];
    s.field.visible = explored(point.x, point.z);
    if (s.vortex) s.vortex.rotation.z = G.time * 0.48;
    if (s.cart) s.cart.position.z = s.cart.userData.home + cartTravel(!!G.scn.own[k], G.ecoT) * 0.45;
  }
}
function paint(s: Shown, k: number): void {
  displayField(s, k);
  if (s.cache && s.slot !== undefined && !!G.scn.own[k] !== !!s.collected) {
    s.collected = !!G.scn.own[k];
    const p = LAYER.sites[k];
    const pose = new THREE.Matrix4().setPosition(p.x, groundY(p.x, p.z), p.z);
    if (s.collected) pose.makeScale(0, 0, 0);
    models.set(s.slot, pose);
  }
  if (s.wagon) {
    const { slot, pose, z } = s.wagon;
    const offset = cartTravel(!!G.scn.own[k], G.ecoT);
    pose.elements[14] = z + offset;
    pose.elements[12] = LAYER.sites[k].x + offset * 0.18;
    models.set(slot, pose);
  }
  const label = s.label;
  const p = LAYER.sites[k];
  label.paint(siteInk(siteKnown(k), s.cache, !!G.scn.own[k]));
  if (!label.visible) return;
  label.anchor(camera, p.x, s.top, p.z);
}

const changed = (): boolean => builtVer !== LAYOUT.mapVer || builtDoc !== LAYER.doc;

/** Discard the previous map's indices before the guest renderers run. Place the models after the other
 *  buildings as usual so the order of seeded flame and particle effects stays the same. */
export function syncSites(): void {
  if (changed()) clearFieldHalls();
}

export function mapView(): void {
  if (changed()) rebuild();
  for (let k = 0; k < shown.length; k++) paint(shown[k], k);
  updateTufts(models);
  models.update();
  campView();
  zoneTexUpdate();
}
