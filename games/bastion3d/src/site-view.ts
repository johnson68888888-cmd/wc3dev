// Construction sites: the real model appears from the ground up inside a green see-through shell of the whole.
import { cutModel, ModelInstances, type ModelSlot, opaque } from '@wc3dev/render';
import { abs, dot, normalView, positionViewDirection, positionWorld, sin, smoothstep, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { modelParts } from './building-models.ts';
import type { BuildingKey } from './data/buildings.ts';
import { BUILDING_FX } from './data/view.ts';
import { scene } from './render.ts';
import { edgeSize, SITE_KEYS, siteCut } from './site-logic.ts';
import { GU } from './uniforms.ts';

const LOOK = BUILDING_FX.site;
/** Per-instance world height of the cut. */
const CUT = 'siteCut';
/** Model key of the edge slabs (a unit box scaled per site; no building key starts with '#'). */
const EDGE_KEY = '#edge';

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
/** The bright cut line: an additive slab of the shell's colour. */
function edgeMaterial(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  m.blending = THREE.AdditiveBlending;
  m.colorNode = opaque(vec3(...LOOK.rgb).mul(LOOK.edge));
  return m;
}

/** Every site instanced per (model, part): the solid parts below the cut, one shell above it, one slab batch for
 *  all edges; all meshes exist from load, so warmUp compiles them. */
const sites = new ModelInstances(
  new Map([
    ...SITE_KEYS.map((k) => [k, cutModel(modelParts(k), SHELL, CUT)] as const),
    [EDGE_KEY, [{ geo: new THREE.BoxGeometry(), mat: edgeMaterial() }]],
  ]),
  { castShadow: false, floats: [CUT] },
);
scene.add(sites.group);
const _m = new THREE.Matrix4();

/** One site: its model copy (cut per instance) and its edge slab. */
export interface SiteView {
  key: BuildingKey;
  slot: ModelSlot;
  edge: ModelSlot;
}

/** A site view for building `key`. */
export function siteTake(key: BuildingKey): SiteView {
  return { key, slot: sites.add(key), edge: sites.add(EDGE_KEY) };
}
/** Removes the site's copies. */
export function siteGive(v: SiteView): void {
  sites.remove(v.slot);
  sites.remove(v.edge);
}
/** Puts the site at (x, ground y, z) with the cut at `prog` (0..1) of the model's height. */
export function siteSet(v: SiteView, x: number, y: number, z: number, prog: number): void {
  const cut = siteCut(v.key, y, prog);
  sites.set(v.slot, _m.makeTranslation(x, y, z));
  sites.setFloat(v.slot, CUT, cut);
  const [sx, sy, sz] = edgeSize(v.key);
  sites.set(v.edge, _m.makeScale(sx, sy, sz).setPosition(x, cut, z));
}
/** After this frame's `siteSet` calls: refits culling bounds. */
export function siteFrame(): void {
  sites.update();
}
