// Landmarks of a hand-made map in 3D: their models (Tripo), rebuilt with the map, and a ground ring per
// landmark that fills toward our colour as it is captured (gold for an unopened treasure); zone tints follow.

import { ModelInstances, type ModelSlot, SHADOW_LAYER } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import { modelParts } from '../buildings/building-models.ts';
import { BEACON_FIRE } from '../data/building-flow.ts';
import { LANDMARK_FINISH } from '../data/building-study.ts';
import { MAP_LOOK, type MapLayer } from '../data/map-layer.ts';
import { CAMP_LOOK } from '../data/view.ts';
import { addFlame, type Flame, removeFlame } from '../fire/flames.ts';
import { scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { LAYOUT } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { campView } from '../zombies/camp-view.ts';
import { LAYER } from './layer-gen.ts';
import { clearGroundProps, siteGroundProps, updateTufts } from './site-props.ts';
import { zoneTexUpdate } from './zone-tex.ts';

const R = MAP_LOOK.ring;
const ringGeo = new THREE.RingGeometry(R.r0, R.r1, 80).rotateX(-Math.PI / 2);
// Attach all variants before warmUp. A close camera can reveal an off-screen map objective mid-battle.
const catalog = new Map(Object.keys(LANDMARK_FINISH).map((key) => [key, modelParts(key)] as const));
const models = new ModelInstances(catalog, { capacity: CAMP_LOOK.capacity, shadowLayer: SHADOW_LAYER });
scene.add(models.group);
const root = new THREE.Group();
scene.add(root);

interface Shown {
  flame?: Flame;
  slot: ModelSlot;
  ring: THREE.InstancedMesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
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
    s.ring.material.dispose();
    s.ring.dispose();
  }
  clearGroundProps(models);
  root.clear();
  shown = [];
  const doc = LAYER.doc;
  doc?.sites.forEach((d, k) => {
    const p = LAYER.sites[k];
    const y = groundY(p.x, p.z);
    const slot = models.add(d.kind === 'tower' ? 'ruin' : d.kind);
    const pose = new THREE.Matrix4().setPosition(p.x, y, p.z);
    models.set(slot, pose);
    siteGroundProps(models, d.kind, pose);
    const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
    const ring = new THREE.InstancedMesh(ringGeo, mat, 1);
    ring.position.set(p.x, y + R.y, p.z);
    ring.renderOrder = 1;
    root.add(ring);
    const flame = d.kind === 'beacon' ? addFlame(ring, 0, BEACON_FIRE.height - R.y, 0, BEACON_FIRE.size) : undefined;
    if (flame) flame.spread = BEACON_FIRE.spread;
    shown.push({ slot, ring, cache: d.kind === 'cache', flame });
  });
}

/** Ring colour of landmark k: grey to ours by capture progress; an unopened treasure glows gold. */
function paint(s: Shown, k: number): void {
  const m = s.ring.material;
  const own = G.scn.own[k] ?? 0;
  if (s.cache) {
    s.ring.visible = !own;
    m.color.setRGB(R.cache[0], R.cache[1], R.cache[2]);
    m.opacity = 0.7;
    return;
  }
  const t = own ? 1 : (G.scn.prog[k] ?? 0);
  m.color.setRGB(
    R.idle[0] + (R.ours[0] - R.idle[0]) * t,
    R.idle[1] + (R.ours[1] - R.idle[1]) * t,
    R.idle[2] + (R.ours[2] - R.idle[2]) * t,
  );
  m.opacity = 0.42 + 0.43 * t;
}

/** Per frame: rebuilds with the map, repaints the rings, refreshes the zone tint. */
export function mapView(): void {
  if (builtVer !== LAYOUT.mapVer || builtDoc !== LAYER.doc) rebuild();
  for (let k = 0; k < shown.length; k++) paint(shown[k], k);
  updateTufts(models);
  models.update();
  campView();
  zoneTexUpdate();
}
