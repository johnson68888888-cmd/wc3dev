// Order marker (WC3 style): a ring closing in on the clicked point with four inward chevrons; green move, red attack.
import { type FxIn, FxInstances, uRgb } from '@wc3dev/render';
import { abs, atan, clamp, exp, float, fract, mix, positionGeometry, pow, step, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { UNIT_VIEW } from './data/view.ts';
import { groundY } from './heights.ts';
import { scene } from './render.ts';

const MARK = UNIT_VIEW.marker;

/** Unit disc; seed ≥ 0.5 draws the attack colour. */
function markerMat({ t, seed }: FxIn): THREE.MeshBasicNodeMaterial {
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  m.blending = THREE.AdditiveBlending;
  m.polygonOffset = true;
  m.polygonOffsetFactor = -4;
  const p = positionGeometry.xz;
  const r = p.length();
  const rr = mix(1, MARK.end, float(1).sub(pow(t.oneMinus(), 3)));
  const ring = exp(abs(r.sub(rr)).mul(-28));
  // four chevrons just outside the ring, their tips pointing at the centre
  const s = fract(
    atan(p.y, p.x)
      .div(Math.PI / 2)
      .add(0.5),
  ).sub(0.5);
  const chevron = exp(abs(r.sub(rr.add(0.12).add(abs(s).mul(0.5)))).mul(-36)).mul(step(abs(s), 0.16));
  const dot = exp(r.mul(-12)).mul(0.5);
  const fade = clamp(t.mul(-1).add(1), 0, 1).mul(clamp(t.mul(20), 0, 1));
  const col = mix(uRgb(MARK.move), uRgb(MARK.attack), step(0.5, seed));
  m.colorNode = vec4(col.mul(ring.add(chevron).add(dot).mul(fade)), 1);
  return m;
}

const markers = new FxInstances(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), markerMat, 4);
markers.mesh.renderOrder = 2;
scene.add(markers.mesh);
const shot = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 1, sx: MARK.size, sy: 1, sz: MARK.size, life: MARK.life };

/** A marker where an order goes: green for move / patrol / rally, red for attack. */
export function fxMarker(x: number, z: number, attack = false): void {
  shot.x = x;
  shot.y = groundY(x, z) + MARK.y;
  shot.z = z;
  markers.fire(shot, attack ? 0.75 : 0.25);
}
export function markerStep(dt: number): void {
  markers.step(dt);
}
