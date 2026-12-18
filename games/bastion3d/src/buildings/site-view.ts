// Construction sites: the real model rises from the ground inside wooden scaffolding and a faint outline of the whole.
import { cutModel, ModelInstances, type ModelSlot } from '@wc3dev/render';
import { abs, dot, normalView, positionViewDirection, positionWorld, sin, smoothstep, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { BUILDING_ASSETS } from '../data/building-study.ts';
import type { BuildingKey } from '../data/buildings.ts';
import { BUILDING_FX } from '../data/view.ts';
import { M } from '../render/materials.ts';
import { scene } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { modelParts, modelTop } from './building-models.ts';
import type { Building } from './buildings.ts';
import { researchAt } from './research-state.ts';
import { isHordeModel, POLES, poleBox, SITE_KEYS, siteCut } from './site-logic.ts';

/** The base shell stands behind scaffolding until the shared research job ends or is cancelled. */
export function fortSite(b: Building, v: { site: SiteView | null; y: number; placed: boolean }): boolean {
  if (b.def.key !== 'cc' || !b.done) return false;
  if (researchAt(b.id)?.key === 'cc') {
    v.site ??= siteTake('cc');
    siteSet(v.site, b.x, v.y, b.z, 1);
    return true;
  }
  if (v.site) {
    siteGive(v.site);
    v.site = null;
    v.placed = false;
  }
  return false;
}
const LOOK = BUILDING_FX.site;
/** Per-instance world height of the cut. */
const CUT = 'siteCut';
/** Model key of the scaffold poles (a unit box scaled per pole; no building key starts with '#'). */
const POLE_KEY = '#pole';

/** Faint neutral fresnel outline with slow scan lines, see-through: unlike the green / red placement ghost it reads
 *  as the plan of the finished building; one program for every site. */
function shellMaterial(): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  const f = abs(dot(normalView, positionViewDirection)).oneMinus().pow(2);
  const scan = smoothstep(0.8, 1, sin(positionWorld.y.mul(LOOK.scanFreq).sub(GU.uTime.mul(LOOK.scanSpeed))));
  const k = f.mul(LOOK.rim).add(scan.mul(LOOK.scan));
  m.colorNode = vec4(vec3(...LOOK.rgb).mul(k), k.min(1).mul(LOOK.alpha));
  return m;
}
const SHELL = shellMaterial();

// A building under construction has no working lamps, water or wind. All solid lifts share one shader.
function siteParts(key: BuildingKey) {
  const parts = modelParts(BUILDING_ASSETS && key === 'ballista' ? 'ballistaFull' : key).map(({ geo, mat }) => {
    if (!(mat instanceof THREE.MeshStandardNodeMaterial) || !mat.map) return { geo, mat };
    const solid = new THREE.MeshStandardNodeMaterial({ map: mat.map, vertexColors: true, roughness: 0.8 });
    return { geo, mat: solid };
  });
  return cutModel(parts, SHELL, CUT);
}

/** Every site instanced per (model, part): the solid parts below the cut, one shell above it, one pole batch for
 *  all scaffolds; all meshes exist from load, so warmUp compiles them. */
const sites = new ModelInstances(
  new Map([
    ...SITE_KEYS.filter((key) => !isHordeModel(key)).map((k) => [k, siteParts(k)] as const),
    [POLE_KEY, [{ geo: new THREE.BoxGeometry(), mat: M.wood }]],
  ]),
  { castShadow: false, floats: [CUT] },
);
scene.add(sites.group);
const _m = new THREE.Matrix4();
const _box = new Float32Array(6);

/** One site: its model copy (cut per instance) and its scaffold poles. */
export interface SiteView {
  key: BuildingKey;
  slot: ModelSlot;
  poles: ModelSlot[];
}

/** A site view for building `key`. */
export function siteTake(key: BuildingKey): SiteView {
  const poles: ModelSlot[] = [];
  for (let i = 0; i < POLES; i++) poles.push(sites.add(POLE_KEY));
  return { key, slot: sites.add(key), poles };
}
/** Removes the site's copies. */
export function siteGive(v: SiteView): void {
  sites.remove(v.slot);
  for (let i = 0; i < POLES; i++) sites.remove(v.poles[i]);
}
/** Puts the site at (x, ground y, z) with the cut at `prog` (0..1) of the model's height. */
export function siteSet(v: SiteView, x: number, y: number, z: number, prog: number): void {
  const cut = siteCut(modelTop(v.key), y, prog);
  sites.set(v.slot, _m.makeTranslation(x, y, z));
  sites.setFloat(v.slot, CUT, cut);
  for (let i = 0; i < POLES; i++) {
    const b = poleBox(v.key, i, y, cut, _box);
    sites.set(v.poles[i], _m.makeScale(b[3], b[4], b[5]).setPosition(x + b[0], b[1], z + b[2]));
  }
}
/** After this frame's `siteSet` calls: refits culling bounds. */
export function siteFrame(): void {
  sites.update();
}
