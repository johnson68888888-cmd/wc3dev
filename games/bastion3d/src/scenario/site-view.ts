// Landmarks of a hand-made map in 3D: their models (site-models.ts), rebuilt with the map, and a ground ring per
// landmark that fills toward our colour as it is captured (gold for an unopened treasure); zone tints follow.
import * as THREE from 'three/webgpu';
import { modelFor } from '../buildings/building-models.ts';
import { MAP_LOOK, type MapLayer } from '../data/map-layer.ts';
import { scene } from '../render/render.ts';
import { G } from '../sim/game-state.ts';
import { LAYOUT } from '../world/grid.ts';
import { groundY } from '../world/heights.ts';
import { campView } from '../zombies/camp-view.ts';
import { LAYER } from './layer-gen.ts';
import { SITE_MODELS } from './site-models.ts';
import { zoneTexUpdate } from './zone-tex.ts';

const R = MAP_LOOK.ring;
const ringGeo = new THREE.RingGeometry(R.r0, R.r1, 40).rotateX(-Math.PI / 2);
const root = new THREE.Group();
scene.add(root);

interface Shown {
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicNodeMaterial>;
  cache: boolean;
}
let shown: Shown[] = [];
let builtVer = -1;
let builtDoc: MapLayer | null = null;

/** Drops the old landmarks and places the current map's. */
function rebuild(): void {
  builtVer = LAYOUT.mapVer;
  builtDoc = LAYER.doc;
  for (const s of shown) s.ring.material.dispose();
  root.clear();
  shown = [];
  const doc = LAYER.doc;
  if (!doc) return;
  doc.sites.forEach((d, k) => {
    const p = LAYER.sites[k];
    const y = groundY(p.x, p.z);
    const g = modelFor(`site:${d.kind}`, SITE_MODELS[d.kind]);
    g.position.set(p.x, y, p.z);
    g.rotation.y = (k * 2.39996) % (Math.PI * 2);
    root.add(g);
    const mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
    const ring = new THREE.Mesh(ringGeo, mat);
    ring.position.set(p.x, y + R.y, p.z);
    ring.renderOrder = 1;
    root.add(ring);
    shown.push({ ring, cache: d.kind === 'cache' });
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
  m.opacity = 0.35 + 0.5 * t;
}

/** Per frame: rebuilds with the map, repaints the rings, refreshes the zone tint. */
export function mapView(): void {
  if (builtVer !== LAYOUT.mapVer || builtDoc !== LAYER.doc) rebuild();
  for (let k = 0; k < shown.length; k++) paint(shown[k], k);
  campView();
  zoneTexUpdate();
}
