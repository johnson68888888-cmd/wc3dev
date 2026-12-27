// Rings on the ground under what is selected: solid for the player's own, dashed for the deputy's, red for a foe.
import { lerp } from '@wc3dev/core';
import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import type { Building } from '../buildings/buildings.ts';
import { giantRing, isGiant } from '../data/lords.ts';
import { bodyScale } from '../data/unit-boost.ts';
import { CROWD_LOD } from '../data/view.ts';
import { SOLDIER_LOOK, UNIT_VIEW } from '../data/view-units.ts';
import { ZT } from '../data/zombies.ts';
import { POINTED } from '../input/pointed.ts';
import { sel, selZombieRow } from '../input/selection.ts';
import { CAM } from '../render/camera.ts';
import { inView } from '../render/in-view.ts';
import { scene } from '../render/render.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { groundY } from '../world/heights.ts';
import { Z, zRowOf } from '../zombies/zombies.ts';
import { distantRing, selectionRing } from './selection-ring.ts';
import type { Soldier } from './units.ts';

const { ring: RING, hoverRing } = UNIT_VIEW;
const FOE = UNIT_VIEW.enemyRing;
/** One shader for them all, so that no ring has a pipeline of its own. */
function rings(color: readonly [number, number, number], opacity: number, max: number, dashed = false) {
  const material = new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false });
  material.color.setRGB(...color);
  const mesh = new THREE.InstancedMesh(selectionRing(dashed), material, max);
  mesh.frustumCulled = false;
  showInstances(mesh, 0);
  mesh.renderOrder = 3;
  scene.add(mesh);
  return { mesh, max, n: 0 };
}
/** The last two lie, fainter, under whoever a click would select. */
const RINGS = {
  own: rings(RING.color, RING.opacity, RING.max),
  ai: rings(RING.color, RING.opacity, RING.max, true),
  enemy: rings(FOE.color, RING.opacity, RING.max),
  overOwn: rings(hoverRing.own, hoverRing.opacity, 1),
  overFoe: rings(hoverRing.foe, hoverRing.opacity, 1),
};
const formations = [RINGS.own, RINGS.ai].map((r, i) => ({
  ring: r,
  near: r.mesh.geometry.index,
  far: distantRing(i === 1),
}));
type RingKind = keyof typeof RINGS;
/** Whose ring o wears. */
const ringKind = (o: Building | Soldier): RingKind =>
  !isAlly(HUMAN, o.f) ? 'enemy' : o.f !== HUMAN || o.ai ? 'ai' : 'own';
function ring(x: number, z: number, r: number, kind: RingKind, deep = r): void {
  const k = RINGS[kind];
  if (k.n < k.max && inView(x, z, 1 + Math.max(r, deep)))
    setInstance(k.mesh, k.n++, x, groundY(x, z) + RING.y, z, 0, r, 1, deep);
}
function zombieRing(i: number, a: number, kind: RingKind): void {
  const size = giantRing(Z.rank[i]) ?? ZT[Z.type[i]].rad * Z.sc[i] * FOE.perRad;
  ring(lerp(Z.px[i], Z.x[i], a), lerp(Z.pz[i], Z.z[i], a), size, kind);
}
function soldierRing(s: Soldier, a: number, kind: RingKind): void {
  if (!s.alive) return;
  const { guest, key, sc } = s.def;
  ring(
    lerp(s.px, s.x, a),
    lerp(s.pz, s.z, a),
    guest ? guest.body * 1.6 : isGiant(key) ? sc * 0.4 : bodyScale(s.def),
    kind,
  );
}
function buildingRing(b: Building): void {
  if (!b.alive) return;
  const wide = (w: number): number => w * UNIT_VIEW.ringPerW + UNIT_VIEW.ringPad;
  ring(b.x, b.z, wide(b.def.w), ringKind(b), wide(b.def.depth ?? b.def.w));
}
function hoverRingUnder(a: number): void {
  const { s, id } = POINTED;
  if (s && !sel.units.has(s)) soldierRing(s, a, 'overOwn');
  const row = id < 0 || id === sel.z?.id ? -1 : zRowOf(id, -1);
  if (row >= 0) zombieRing(row, a, 'overFoe');
}

function formationRings(): void {
  const lod = CROWD_LOD.panorama;
  const mass = SOLDIER_LOOK.mass;
  for (const { ring, near, far } of formations) {
    const geo = ring.mesh.geometry;
    const wide = geo.index === far;
    const dense = ring.n >= (wide ? mass.leave : mass.enter);
    const index = dense && CAM.dist >= (wide ? lod.near : lod.far) ? far : near;
    if (geo.index !== index) geo.setIndex(index);
  }
}
/** Per display frame, after the soldiers. */
export function drawRings(a: number): void {
  for (const k of Object.values(RINGS)) k.n = 0;
  for (const s of sel.units) soldierRing(s, a, ringKind(s));
  for (const b of sel.bs) buildingRing(b);
  const foe = sel.z ? selZombieRow(sel.z) : -1;
  if (foe >= 0) zombieRing(foe, a, 'enemy');
  hoverRingUnder(a);
  formationRings();
  for (const { mesh, n } of Object.values(RINGS)) showInstances(mesh, n);
}
