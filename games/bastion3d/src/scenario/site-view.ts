// Landmark models, names and zone tints for authored and random maps.

import { ModelInstances, type ModelSlot, SHADOW_LAYER } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { modelParts, modelTop } from '../buildings/building-models.ts';
import { BEACON_FIRE } from '../data/building-flow.ts';
import { LANDMARK_FINISH } from '../data/building-study.ts';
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
import { SiteLabel } from './site-label.ts';
import { clearGroundProps, siteGroundProps, updateTufts } from './site-props.ts';
import { zoneTexUpdate } from './zone-tex.ts';

const L = MAP_LOOK.label;
// Warm the lettering pipeline even before founding, when a random map has no sites.
const sample = new SiteLabel(MAP_SITE.mine.name);
scene.add(sample);
// Attach all variants before warmUp. A close camera can reveal an off-screen map objective mid-battle.
const catalog = new Map(Object.keys(LANDMARK_FINISH).map((key) => [key, modelParts(key)] as const));
const models = new ModelInstances(catalog, { capacity: CAMP_LOOK.capacity, shadowLayer: SHADOW_LAYER });
scene.add(models.group);
const root = new THREE.Group();
scene.add(root);

interface Shown {
  flame?: Flame;
  slot: ModelSlot;
  label: SiteLabel;
  top: number;
  cache: boolean;
}
let shown: Shown[] = [];
let builtVer = -1;
let builtDoc: MapLayer | null = null;

/** Drops the old landmarks and places the current map's. */
function rebuild(): void {
  builtVer = LAYOUT.mapVer;
  builtDoc = LAYER.doc;
  for (const s of shown) {
    if (s.flame) removeFlame(s.flame);
    models.remove(s.slot);
    s.label.geometry.dispose();
  }
  clearGroundProps(models);
  root.clear();
  shown = [];
  const doc = LAYER.doc;
  doc?.sites.forEach((d, k) => {
    const p = LAYER.sites[k];
    const y = groundY(p.x, p.z);
    const key = d.kind === 'tower' ? 'ruin' : d.kind;
    const slot = models.add(key);
    const pose = new THREE.Matrix4().setPosition(p.x, y, p.z);
    models.set(slot, pose);
    siteGroundProps(models, d.kind, pose);
    const label = new SiteLabel(siteName(k));
    label.position.set(p.x, y, p.z);
    root.add(label);
    const flame = d.kind === 'beacon' ? addFlame(root, p.x, y + BEACON_FIRE.height, p.z, BEACON_FIRE.size) : undefined;
    if (flame) flame.spread = BEACON_FIRE.spread;
    const top = y + Math.max(modelTop(key), flame ? BEACON_FIRE.height + L.flame : 0);
    shown.push({ slot, label, top, cache: d.kind === 'cache', flame });
  });
}

function paint(s: Shown, k: number): void {
  const label = s.label;
  const p = LAYER.sites[k];
  label.paint(siteInk(explored(p.x, p.z), s.cache, !!G.scn.own[k]));
  if (!label.visible) return;
  const anchor = label.position.set(p.x, s.top, p.z);
  const size = THREE.MathUtils.clamp(camera.position.distanceTo(anchor) * L.distanceScale, L.minSize, L.maxSize);
  label.scale.setScalar(size);
  label.quaternion.copy(camera.quaternion);
  // Keep a screen-up gap even when the camera looks straight down.
  label.translateY(L.clearance + size / 2);
}

export function mapView(): void {
  if (builtVer !== LAYOUT.mapVer || builtDoc !== LAYER.doc) rebuild();
  for (let k = 0; k < shown.length; k++) paint(shown[k], k);
  updateTufts(models);
  models.update();
  campView();
  zoneTexUpdate();
}
