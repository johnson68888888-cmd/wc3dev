// Shared flight and breath pose. Resolve the beam origin after the body and neck have pitched.
import * as THREE from 'three/webgpu';
import { mouthPosition, poseWyrm, wyrmBody } from './wyrm-glb.ts';
import { buildBreath, coreMat } from './wyrm-mats.ts';

const duration = 0.78;
export const strokeDuration = { hover: 1.65, fly: 1.16 };
export function flightLift(ph: number): number {
  return -0.245 * Math.cos(ph - 0.62) - 0.037 * Math.sin(ph * 2);
}

export function makeWyrmRig() {
  const root = new THREE.Group();
  root.rotation.order = 'YXZ';
  const coreOrb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.24, 1), coreMat);
  coreOrb.position.set(0, -0.55, 0.7);
  root.add(wyrmBody, coreOrb);
  const breath = buildBreath();
  const beams = [breath.breathOuter, breath.breathInner];
  return { root, coreOrb, beams, breathK: breath.breathK };
}
type Rig = ReturnType<typeof makeWyrmRig>;
export function flapWyrm(rig: Rig, ph: number, bt: number, glow: number, hover = 0): void {
  const f = Math.min(1, Math.max(0, bt / duration));
  poseWyrm(ph / (Math.PI * 2), f, glow, hover);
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
  mouthPosition(maw);
  target.set(tx, ty, tz);
  const len = Math.max(1, maw.distanceTo(target));
  for (const b of rig.beams) {
    b.position.copy(maw);
    b.lookAt(target);
    b.scale.set(1, 1, len);
  }
  return true;
}
