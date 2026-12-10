// Flying Frost Wyrm (冰霜巨龙 / Sindragosa) 3D rig & view: articulated flapping skeletal ice wings, glowing cyan
// ribcage soul-core, horned skull with breath jaw, undulating 4-segment tail and additive TSL Frost Breath cone.
// Joins `scene` at module load so warmUp() compiles every shader once (0 late compiles).
import { lerp, lerpAngle } from '@wc3dev/core';
import { uRgb } from '@wc3dev/render';
import { abs, normalView, positionGeometry, pow, sin, smoothstep, uniform, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { blobPush } from './bars.ts';
import { G } from './game-state.ts';
import { groundY } from './heights.ts';
import { LCOL } from './hero-look.ts';
import { fxSparks, R } from './particles.ts';
import { scene } from './render.ts';
import { GU } from './uniforms.ts';

const CRUISE_H = 4.6;
const BREATH_DUR = 0.72;

const boneMat = new THREE.MeshStandardNodeMaterial({ color: 0x8ea4b8, roughness: 0.42, metalness: 0.25 });
boneMat.emissiveNode = uRgb([0.04, 0.14, 0.22]).mul(pow(abs(normalView.z).oneMinus(), 2.2));

const wingMat = new THREE.MeshStandardNodeMaterial({
  color: 0x2a5678,
  roughness: 0.3,
  metalness: 0.15,
  transparent: true,
  opacity: 0.78,
  side: THREE.DoubleSide,
});
wingMat.emissiveNode = uRgb([0.08, 0.36, 0.56]).mul(pow(abs(normalView.z).oneMinus(), 1.4).add(0.25));

const coreMat = new THREE.MeshBasicNodeMaterial({ fog: false });
const corePulse = sin(GU.uTime.mul(5.5)).mul(0.25).add(0.95);
coreMat.colorNode = vec4(uRgb(LCOL.frost).mul(2.1).mul(corePulse), 1);

const breathK = uniform(0);
const breathMat = new THREE.MeshBasicNodeMaterial({
  transparent: true,
  depthWrite: false,
  fog: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
});
breathMat.forceSinglePass = true;
const bLen = positionGeometry.z;
const bWave = sin(bLen.mul(16).sub(GU.uTime.mul(36)))
  .mul(0.25)
  .add(0.85);
const bRim = pow(abs(normalView.z).oneMinus(), 1.2).mul(0.55).add(0.45);
breathMat.colorNode = vec4(
  uRgb([0.45, 1.35, 2.2])
    .mul(smoothstep(0, 0.08, bLen))
    .mul(smoothstep(1, 0.25, bLen))
    .mul(bWave)
    .mul(bRim)
    .mul(breathK),
  1,
);

function part(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: readonly [number, number, number],
  rot: readonly [number, number, number] = [0, 0, 0],
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(pos[0], pos[1], pos[2]);
  m.rotation.set(rot[0], rot[1], rot[2]);
  return m;
}

interface WingRig {
  inner: THREE.Group;
  outer: THREE.Group;
}

function buildWing(sx: number): WingRig {
  const inner = new THREE.Group();
  inner.position.set(sx * 0.42, 0.25, 0.35);
  inner.add(part(new THREE.BoxGeometry(1.55, 0.1, 0.12), boneMat, [sx * 0.78, 0, 0.08]));
  inner.add(part(new THREE.BoxGeometry(1.5, 0.03, 1.15), wingMat, [sx * 0.76, -0.02, -0.45]));
  inner.add(part(new THREE.ConeGeometry(0.08, 0.42, 4), boneMat, [sx * 1.52, 0.08, 0.22], [0.85, 0, -sx * 0.25]));
  const outer = new THREE.Group();
  outer.position.set(sx * 1.54, 0, 0.08);
  outer.add(part(new THREE.BoxGeometry(1.75, 0.08, 0.1), boneMat, [sx * 0.88, 0, -0.1], [0, sx * 0.14, 0]));
  outer.add(part(new THREE.BoxGeometry(1.65, 0.025, 1.05), wingMat, [sx * 0.82, -0.02, -0.62], [0, sx * 0.16, 0]));
  for (let i = 0; i < 3; i++) {
    outer.add(
      part(
        new THREE.BoxGeometry(0.06, 0.05, 1.15 - i * 0.18),
        boneMat,
        [sx * (0.45 + i * 0.55), 0, -0.58],
        [0, sx * (0.18 + i * 0.14), 0],
      ),
    );
  }
  inner.add(outer);
  return { inner, outer };
}

function buildHead(): { neck: THREE.Group; jaw: THREE.Group } {
  const neck = new THREE.Group();
  neck.position.set(0, 0.18, 1.05);
  for (let i = 0; i < 3; i++) {
    neck.add(
      part(new THREE.BoxGeometry(0.32 - i * 0.03, 0.28 - i * 0.02, 0.34), boneMat, [0, i * 0.08, 0.22 + i * 0.3]),
    );
    neck.add(part(new THREE.ConeGeometry(0.06, 0.24, 4), coreMat, [0, 0.22 + i * 0.08, 0.22 + i * 0.3], [-0.45, 0, 0]));
  }
  const skull = new THREE.Group();
  skull.position.set(0, 0.26, 1.18);
  skull.add(part(new THREE.BoxGeometry(0.46, 0.34, 0.72), boneMat, [0, 0.08, 0.22]));
  skull.add(part(new THREE.BoxGeometry(0.3, 0.2, 0.56), boneMat, [0, 0.02, 0.72]));
  for (const sx of [-1, 1]) {
    skull.add(part(new THREE.SphereGeometry(0.075, 6, 5), coreMat, [sx * 0.19, 0.12, 0.42]));
    skull.add(part(new THREE.ConeGeometry(0.09, 0.82, 5), boneMat, [sx * 0.24, 0.32, -0.22], [-0.95, 0, -sx * 0.42]));
    skull.add(part(new THREE.ConeGeometry(0.055, 0.42, 4), boneMat, [sx * 0.16, 0.26, -0.1], [-0.7, 0, -sx * 0.22]));
  }
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.08, 0.18);
  jaw.add(part(new THREE.BoxGeometry(0.28, 0.11, 0.72), boneMat, [0, -0.04, 0.38]));
  jaw.add(part(new THREE.SphereGeometry(0.14, 6, 5), coreMat, [0, 0.02, 0.42]));
  skull.add(jaw);
  neck.add(skull);
  return { neck, jaw };
}

function buildTail(): THREE.Group[] {
  const segs: THREE.Group[] = [];
  let parent: THREE.Object3D = root;
  for (let i = 0; i < 4; i++) {
    const g = new THREE.Group();
    g.position.set(0, i === 0 ? 0.05 : 0, i === 0 ? -1.05 : -0.78);
    const s = 1 - i * 0.18;
    g.add(part(new THREE.BoxGeometry(0.32 * s, 0.26 * s, 0.76), boneMat, [0, 0, -0.38]));
    g.add(part(new THREE.ConeGeometry(0.06 * s, 0.3 * s, 4), coreMat, [0, 0.22 * s, -0.35], [-0.55, 0, 0]));
    if (i === 3) {
      g.add(part(new THREE.ConeGeometry(0.22, 0.72, 4), coreMat, [0, 0, -0.92], [-Math.PI / 2, 0, 0]));
    }
    parent.add(g);
    parent = g;
    segs.push(g);
  }
  return segs;
}

const root = new THREE.Group();
root.visible = false;
// Armored skeletal ribcage enclosing a blazing icy draconic soul-core
root.add(part(new THREE.BoxGeometry(0.76, 0.56, 1.9), boneMat, [0, 0.12, 0.05]));
root.add(part(new THREE.OctahedronGeometry(0.46, 1), coreMat, [0, 0.06, 0.12]));
for (let i = 0; i < 5; i++) {
  const rz = 0.72 - i * 0.36;
  for (const sx of [-1, 1]) {
    root.add(part(new THREE.BoxGeometry(0.12, 0.56, 0.1), boneMat, [sx * 0.44, -0.02, rz], [0, 0, sx * 0.24]));
  }
  root.add(part(new THREE.ConeGeometry(0.08, 0.38, 4), coreMat, [0, 0.52, rz], [-0.35, 0, 0]));
}
const wingL = buildWing(1);
const wingR = buildWing(-1);
root.add(wingL.inner, wingR.inner);
const { neck, jaw } = buildHead();
root.add(neck);
const tailSegs = buildTail();
scene.add(root);

// Additive frost breath cone aimed from Wyrm's maw to ground target (z in 0..1)
const breathCone = new THREE.Mesh(
  new THREE.CylinderGeometry(0.16, 1.65, 1, 16, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5),
  breathMat,
);
breathCone.visible = false;
breathCone.frustumCulled = false;
breathCone.renderOrder = 3;
scene.add(breathCone);

const lookTmp = new THREE.Vector3();
let mistAcc = 0;

/** Updates the Frost Wyrm rig & breath beam every display frame. */
export function wyrmRender(dt: number, a: number): void {
  const w = G.hero.wyrm;
  if (w.left <= 0) {
    root.visible = false;
    breathCone.visible = false;
    breathK.value = 0;
    return;
  }
  root.visible = true;
  const x = lerp(w.px, w.x, a);
  const z = lerp(w.pz, w.z, a);
  const yaw = lerpAngle(w.pyaw, w.yaw, a);
  const gy = groundY(x, z);
  const age = Math.max(0, w.full - w.left);
  const arrive = Math.min(1, age / 0.85);
  const depart = Math.min(1, w.left / 0.75);
  const env = arrive * depart;
  const flapPh = G.time * 5.8;
  const bob = Math.sin(flapPh) * 0.28;
  const y = gy + CRUISE_H + (1 - arrive) * 9 + (1 - depart) * 6 + bob;
  root.position.set(x, y, z);
  root.rotation.set(0.08 * Math.sin(flapPh - 0.5), yaw, 0);
  root.scale.setScalar(0.85 + 0.3 * env);
  blobPush(x, gy, z, 1.6 * env);
  animateDragon(flapPh, w.breathT);
  updateBreath(x, y, z, yaw, w.tx, w.tz, w.breathT);
  mistAcc += dt * 16;
  for (; mistAcc >= 1; mistAcc--) {
    if (R() < 0.7) fxSparks(x + (R() - 0.5) * 2.8, y - 0.4, z + (R() - 0.5) * 2.8, 1, 1.6);
  }
}

function animateDragon(ph: number, bt: number): void {
  const beat = Math.sin(ph);
  const lag = Math.sin(ph - 0.85);
  wingL.inner.rotation.z = beat * 0.58 + 0.12;
  wingR.inner.rotation.z = -beat * 0.58 - 0.12;
  wingL.outer.rotation.z = lag * 0.52 - 0.15;
  wingR.outer.rotation.z = -lag * 0.52 + 0.15;
  const open = bt < BREATH_DUR ? Math.sin((bt / BREATH_DUR) * Math.PI) : 0;
  neck.rotation.x = 0.08 + open * 0.28;
  jaw.rotation.x = 0.08 + open * 0.65;
  for (let i = 0; i < tailSegs.length; i++) {
    tailSegs[i].rotation.y = Math.sin(ph * 0.8 - i * 0.7) * 0.18;
    tailSegs[i].rotation.x = Math.cos(ph * 0.8 - i * 0.7) * 0.07;
  }
}

function updateBreath(x: number, y: number, z: number, yaw: number, tx: number, tz: number, bt: number): void {
  if (bt >= BREATH_DUR) {
    breathCone.visible = false;
    breathK.value = 0;
    return;
  }
  const f = bt / BREATH_DUR;
  breathK.value = Math.sin(f * Math.PI) * 1.4;
  const mx = x + Math.sin(yaw) * 2.1;
  const my = y + 0.1;
  const mz = z + Math.cos(yaw) * 2.1;
  const ty = groundY(tx, tz) + 0.5;
  const len = Math.max(1, Math.hypot(tx - mx, tz - mz, ty - my));
  breathCone.visible = true;
  breathCone.position.set(mx, my, mz);
  lookTmp.set(tx, ty, tz);
  breathCone.lookAt(lookTmp);
  breathCone.scale.set(1, 1, len);
  if (R() < 0.6) fxSparks(tx + (R() - 0.5) * 3, ty + 0.5, tz + (R() - 0.5) * 3, 2, 3.2);
}
