// Rings on the ground under what is selected: solid for the player's own, dashed for the deputy's, red for a foe.
import { lerp } from '@wc3dev/core';
import { setInstance, showInstances } from '@wc3dev/render';
import * as THREE from 'three/webgpu';
import type { Building } from '../buildings/buildings.ts';
import { giantRing } from '../data/lords.ts';
import { UNIT_VIEW } from '../data/view-units.ts';
import { ZT } from '../data/zombies.ts';
import { sel, selZombieRow } from '../input/selection.ts';
import { scene } from '../render/render.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { groundY } from '../world/heights.ts';
import { Z } from '../zombies/zombies.ts';
import { selectionRing } from './selection-ring.ts';
import type { Soldier } from './units.ts';

const { ring: RING } = UNIT_VIEW;
const RING_MAX = RING.max;
const ringMesh = new THREE.InstancedMesh(
  selectionRing(false),
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(...RING.color),
    transparent: true,
    opacity: RING.opacity,
    depthWrite: false,
  }),
  RING_MAX,
);
ringMesh.frustumCulled = false;
showInstances(ringMesh, 0);
ringMesh.renderOrder = 3;
scene.add(ringMesh);
const dashedRing = new THREE.InstancedMesh(selectionRing(true), ringMesh.material, RING_MAX);
dashedRing.frustumCulled = false;
showInstances(dashedRing, 0);
dashedRing.renderOrder = ringMesh.renderOrder;
scene.add(dashedRing);
// the same shader as the selection rings, so no pipeline of its own
const enemyRing = new THREE.InstancedMesh(
  ringMesh.geometry,
  new THREE.MeshBasicMaterial({
    color: new THREE.Color(...RING.color).setRGB(...UNIT_VIEW.enemyRing.color),
    transparent: true,
    opacity: RING.opacity,
    depthWrite: false,
  }),
  RING_MAX,
);
enemyRing.frustumCulled = false;
showInstances(enemyRing, 0);
enemyRing.renderOrder = 3;
scene.add(enemyRing);
/** A red ring follows the selected zombie. */
function zombieRing(a: number): void {
  const i = sel.z ? selZombieRow(sel.z) : -1;
  if (i < 0) return;
  const x = lerp(Z.px[i], Z.x[i], a);
  const z = lerp(Z.pz[i], Z.z[i], a);
  const size = giantRing(Z.rank[i]) ?? ZT[Z.type[i]].rad * Z.sc[i] * UNIT_VIEW.enemyRing.perRad;
  ring(x, z, size, 'enemy');
}
const RINGS = { own: ringMesh, ai: dashedRing, enemy: enemyRing };
/** Whose ring o wears. */
export const ringKind = (o: Building | Soldier): keyof typeof RINGS =>
  !isAlly(HUMAN, o.f) ? 'enemy' : o.f !== HUMAN || o.ai ? 'ai' : 'own';
const ringN = { own: 0, ai: 0, enemy: 0 };
export function ring(x: number, z: number, r: number, kind: keyof typeof RINGS): void {
  if (ringN[kind] >= RING_MAX) return;
  setInstance(RINGS[kind], ringN[kind]++, x, groundY(x, z) + RING.y, z, 0, r);
}
function buildingRing(b: Building): void {
  if (!b.alive) return;
  const kind = ringKind(b);
  const r = b.def.w * UNIT_VIEW.ringPerW + UNIT_VIEW.ringPad;
  if (!b.def.depth) ring(b.x, b.z, r, kind);
  else if (ringN[kind] < RING_MAX)
    setInstance(
      RINGS[kind],
      ringN[kind]++,
      b.x,
      groundY(b.x, b.z) + RING.y,
      b.z,
      0,
      r,
      1,
      b.def.depth * UNIT_VIEW.ringPerW + UNIT_VIEW.ringPad,
    );
}

/** Per display frame, before the soldiers. */
export function ringsBegin(): void {
  ringN.own = ringN.ai = ringN.enemy = 0;
}
/** After the soldiers: the buildings' and the foe's. */
export function ringsEnd(a: number): void {
  if (sel.bs.size) sel.bs.forEach(buildingRing);
  zombieRing(a);
  showInstances(ringMesh, ringN.own);
  showInstances(dashedRing, ringN.ai);
  showInstances(enemyRing, ringN.enemy);
}
