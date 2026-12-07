// Construction sites: the real model appears from the ground up inside a green see-through shell of the whole.
import { opaque } from '@wc3dev/render';
import { abs, dot, normalView, positionViewDirection, positionWorld, sin, smoothstep, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { modelFor } from './building-models.ts';
import { BDEF, type BuildingDef, type BuildingKey } from './data/buildings.ts';
import { BUILDING_FX } from './data/view.ts';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

const LOOK = BUILDING_FX.site;

/** Green fresnel shell with rising scan lines, see-through; one program for every site. */
function shellMaterial(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const f = abs(dot(normalView, positionViewDirection)).oneMinus().pow(2);
  const scan = smoothstep(0.8, 1, sin(positionWorld.y.mul(LOOK.scanFreq).sub(GU.uTime.mul(LOOK.scanSpeed))));
  const k = f.mul(LOOK.rim).add(LOOK.base).add(scan.mul(LOOK.scan));
  m.colorNode = vec4(vec3(...LOOK.rgb).mul(k), k.min(1).mul(LOOK.alpha));
  return m;
}
const SHELL = shellMaterial();
/** The bright cut line: an additive ring of the shell's colour (shares the shell's look, no extra program). */
const EDGE = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
EDGE.blending = THREE.AdditiveBlending;
EDGE.colorNode = opaque(vec3(...LOOK.rgb).mul(LOOK.edge));

/** One site: the solid model kept below the cut, the shell kept above it, an edge ring at the cut. */
export interface SiteView {
  key: BuildingKey;
  root: THREE.Group;
  below: THREE.Plane;
  above: THREE.Plane;
  edge: THREE.Mesh;
}
const pool = new Map<BuildingKey, SiteView[]>();

function clipped(child: THREE.Object3D, plane: THREE.Plane): THREE.ClippingGroup {
  const g = new THREE.ClippingGroup();
  g.clippingPlanes = [plane];
  g.add(child);
  return g;
}
function build(key: BuildingKey): SiteView {
  const below = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
  const above = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const solid = modelFor(key);
  const shell = modelFor(key);
  shell.traverse((c) => {
    if (c instanceof THREE.Mesh) {
      c.material = SHELL;
      c.castShadow = c.receiveShadow = false;
    }
  });
  solid.traverse((c) => {
    if (c instanceof THREE.Mesh) c.castShadow = false;
  });
  const w = BDEF[key].w * LOOK.edgeW;
  const edge = new THREE.Mesh(new THREE.BoxGeometry(w, LOOK.edgeH, w), EDGE);
  const root = new THREE.Group();
  root.add(clipped(solid, below), clipped(shell, above), edge);
  root.visible = false;
  scene.add(root);
  return { key, root, below, above, edge };
}

/** A site view for building `key` (from the pool). */
export function siteTake(key: BuildingKey): SiteView {
  const v = pool.get(key)?.pop() ?? build(key);
  v.root.visible = true;
  return v;
}
/** Back to the pool, hidden. */
export function siteGive(v: SiteView): void {
  v.root.visible = false;
  const list = pool.get(v.key) ?? [];
  list.push(v);
  pool.set(v.key, list);
}
/** Puts the site at (x, ground y, z) with the cut at `prog` (0..1) of the model's height. */
export function siteSet(v: SiteView, x: number, y: number, z: number, prog: number): void {
  const cut = y + BDEF[v.key].h * LOOK.top * prog;
  v.root.position.set(x, y, z);
  v.below.constant = cut;
  v.above.constant = -cut;
  v.edge.position.y = cut - y;
}
/** One hidden site per building model at load, so warmUp compiles the clipped and shell programs before play. */
export function siteWarm(): void {
  for (const d of Object.values(BDEF) as BuildingDef[]) if (!d.wall) siteGive(build(d.key));
}
