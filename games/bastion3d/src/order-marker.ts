// Order marker (WC3 style): a ring closing in on the clicked point with four inward chevrons; green move, red attack.
// Selected soldiers' Shift-queued orders show as a line through their waypoints.
import { type FxIn, FxInstances, uploadFirst, uRgb } from '@wc3dev/render';
import { ORDER_RULES, type UnitOrder } from '@wc3dev/rts/sim';
import { abs, atan, clamp, exp, float, fract, mix, positionGeometry, pow, step, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { UNIT_VIEW } from './data/view-units.ts';
import { groundY } from './heights.ts';
import { scene } from './render.ts';
import type { Soldier } from './units.ts';
import { Z, zRowOf } from './zombies.ts';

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

const QL = UNIT_VIEW.queueLine;
const qPos = new Float32Array(QL.max * 6);
const qAttr = new THREE.BufferAttribute(qPos, 3);
const qGeo = new THREE.BufferGeometry().setAttribute('position', qAttr);
const qMat = new THREE.LineBasicNodeMaterial({ transparent: true, opacity: QL.opacity, depthWrite: false, fog: false });
qMat.color.setRGB(...QL.color);
const qLine = new THREE.LineSegments(qGeo, qMat);
qLine.frustumCulled = false;
qLine.renderOrder = 2;
// hidden until a soldier has a queue (warmUp still compiles it)
qLine.visible = false;
scene.add(qLine);
let qn = 0;
let px = 0;
let pz = 0;

/** Extends the line from the previous point to order o's point (a target order: where the zombie is now). */
function lineTo(o: UnitOrder): void {
  let x = o.x;
  let z = o.z;
  if (o.kind === 'target') {
    const i = zRowOf(o.target, -1);
    if (i < 0) return;
    x = Z.x[i];
    z = Z.z[i];
  }
  if (!Number.isFinite(x) || qn >= QL.max) return;
  const k = qn++ * 6;
  qPos[k] = px;
  qPos[k + 1] = groundY(px, pz) + QL.y;
  qPos[k + 2] = pz;
  qPos[k + 3] = x;
  qPos[k + 4] = groundY(x, z) + QL.y;
  qPos[k + 5] = z;
  px = x;
  pz = z;
}

function queueOne(s: Soldier): void {
  if (!s.alive || !s.qn) return;
  px = s.x;
  pz = s.z;
  if (ORDER_RULES[s.order.kind].ends) lineTo(s.order);
  for (let i = 0; i < s.qn; i++) lineTo(s.queue[i] as UnitOrder);
}

/** Per frame: the waypoint line of each selected soldier with queued orders, from where it stands. */
export function queueLines(units: ReadonlySet<Soldier>): void {
  qn = 0;
  if (units.size) units.forEach(queueOne);
  qLine.visible = qn > 0;
  qGeo.setDrawRange(0, qn * 2);
  uploadFirst(qAttr, qn * 6);
}
