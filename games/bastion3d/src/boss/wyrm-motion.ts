// Shared flight and breath pose. Resolve the beam origin after the body and neck have pitched.
import * as THREE from 'three/webgpu';
import { WYRM_BODY, WYRM_POSE, wyrmGeo, wyrmMat } from './wyrm-glb.ts';
import { buildBreath, coreMat } from './wyrm-mats.ts';

const duration = 0.78;

export function makeWyrmRig() {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const body = new THREE.Mesh(wyrmGeo, wyrmMat());
  body.frustumCulled = false;
  const c = WYRM_BODY.core;
  const coreOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(c.r, 1), coreMat);
  coreOrb.position.set(...c.at);
  root.add(body, coreOrb);
  const breath = buildBreath();
  const beams = [breath.breathOuter, breath.breathInner];
  return { root, coreOrb, beams, breathK: breath.breathK };
}
type Rig = ReturnType<typeof makeWyrmRig>;
export function flapWyrm(rig: Rig, ph: number, bt: number, glow: number): void {
  const f = Math.min(1, Math.max(0, bt / duration));
  const hold = Math.sin(Math.PI * f);
  const stroke = ph + 0.22 * Math.sin(ph - 0.32);
  WYRM_POSE.beat.value = Math.sin(stroke) * (1 - 0.48 * hold) + 0.47 * hold;
  WYRM_POSE.lag.value = Math.sin(stroke - 0.84 - 0.13 * Math.cos(ph)) * (1 - 0.25 * hold) + 0.19 * hold;
  WYRM_POSE.tail.value = ph * 0.75 + 0.35 * Math.sin(ph * 0.5);
  WYRM_POSE.open.value = 0.13 * Math.sin(ph * 0.48) * (1 - hold) + hold * (1.1 + 0.24 * Math.sin(2 * Math.PI * f));
  WYRM_POSE.glow.value = glow + 0.85 * hold;
  rig.coreOrb.rotation.y = ph * 0.55;
  rig.coreOrb.rotation.x = ph * 0.35;
}
const maw = new THREE.Vector3();
const target = new THREE.Vector3();
export function aimBreath(rig: Rig, tx: number, ty: number, tz: number, bt: number): boolean {
  const active = bt >= 0 && bt < duration;
  for (const b of rig.beams) b.visible = active;
  rig.breathK.value = active ? Math.sin((bt / duration) * Math.PI) * 1.35 : 0;
  if (!active) return false;
  const [, my, mz] = WYRM_BODY.mouth;
  const dip = -0.3 * WYRM_POSE.open.value;
  const dz = mz - WYRM_BODY.neck;
  maw.set(0, dz * Math.sin(dip) + my * Math.cos(dip), WYRM_BODY.neck + dz * Math.cos(dip) - my * Math.sin(dip));
  rig.root.localToWorld(maw);
  target.set(tx, ty, tz);
  const len = Math.max(1, maw.distanceTo(target));
  for (const b of rig.beams) {
    b.position.copy(maw);
    b.lookAt(target);
    b.scale.set(1, 1, len);
  }
  return true;
}
