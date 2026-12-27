// The gate follows passage, the two launchers follow shot time, and the gem breathes on the site clock.

import { fbm, snoise } from '@wc3dev/render';
import { normalGeometry, positionGeometry, sin, smoothstep, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import { clock, emit, glow, halo, light, lodLevel } from './works-air.mjs';
export const ramp = (start, end, v) => {
  const x = Math.max(0, Math.min(1, (v - start) / (end - start)));
  return x * x * (3 - 2 * x);
};
// Keep facets and fissures in object coordinates even when the instance matrix moves the tower.
export function cutStone() {
  const p = [];
  const rings = [
    [-0.51, 0.008],
    [-0.22, 0.246],
    [0.016, 0.317],
    [0.24, 0.241],
    [0.51, 0.008],
  ];
  function point(i, j) {
    const [y, r] = rings[i];
    const theta = ((j + 0.5 * (i % 2)) * Math.PI) / 4;
    p.push(r * Math.sin(theta), y, r * Math.cos(theta));
  }
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 8; j++) {
      const d = i % 2 === 0 ? 1 : -1;
      point(i, j);
      point(i + 1, j);
      point(i, j + d);
      point(i, j + d);
      point(i + 1, j);
      point(i + 1, j + d);
    }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  geo.computeVertexNormals();
  const mat = new T.MeshBasicNodeMaterial({ side: T.DoubleSide, depthWrite: true });
  const v = positionGeometry;
  const f = normalGeometry.dot(vec3(0.56, 0.38, 0.76)).abs();
  const ripple = sin(
    v.y
      .mul(24)
      .add(clock.mul(2.7))
      .add(sin(v.x.mul(11).sub(clock.mul(1.3))).mul(2))
      .add(v.z.mul(17)),
  )
    .mul(0.5)
    .add(0.5);
  const rim = f.oneMinus().pow(3);
  const edge = v.y.abs().mul(1.94).pow(3);
  const core = v.y.mul(3.9).abs().oneMinus().max(0).pow(2);
  const flash = sin(clock.mul(2.1)).mul(0.24).add(0.74);
  mat.colorNode = vec3(0.003, 0.053, 0.098)
    .add(vec3(0.012, 0.52, 0.74).mul(f.pow(6).add(rim).add(edge).add(ripple.pow(6).mul(0.28))))
    .add(vec3(0.026, 0.43, 0.71).mul(core.mul(flash).mul(ripple.mul(0.7).add(0.61))));
  const gem = new T.Mesh(geo, mat);
  const facets = new T.LineSegments(
    new T.EdgesGeometry(geo, 1),
    new T.LineBasicMaterial({ color: 0x88faff, transparent: true, opacity: 0.62, blending: T.AdditiveBlending }),
  );
  gem.add(facets);
  return gem;
}

export function surface(old) {
  const m = new T.MeshStandardNodeMaterial();

  for (const k of [
    'map',
    'metalnessMap',
    'roughnessMap',
    'metalness',
    'roughness',
    'normalMap',
    'vertexColors',
    'side',
  ])
    m[k] = old[k];
  m.color.copy(old.color);
  m.normalScale.copy(old.normalScale);
  return m;
}
export function hotStone(obj, heat) {
  const m = surface(obj.material);
  const p = positionGeometry;
  const fissure = fbm(p.mul(6.8))
    .add(snoise(p.mul(23)).mul(0.19))
    .abs();
  const crack = smoothstep(0.008, 0.099, fissure).oneMinus();
  const k = heat.mul(crack.mul(0.87).add(0.17));
  m.emissiveNode = vec3(1.91, 0.122, 0.012)
    .mul(k)
    .add(vec3(1.34, 0.71, 0.093).mul(k.pow(5)));
  obj.material = m;
}

export function gatePose(root, open, h) {
  const bars = root.getObjectByName('teeth');
  const upper = root.getObjectByName('upper');
  bars.position.y = h * (0.002 + open * 0.42);
  upper.position.copy(bars.position);
  upper.position.y = h * (0.12 + Math.min(0.205, 0.42 * open));
}
const blue = [0.08, 0.78, 1.25];
const green = [0.81, 1.18, 0.035];
export function coreY(t) {
  return 0.036 * Math.sin(t * 1.64);
}
function crystalGlow(t, burst) {
  const pulse = Math.sin(t * 2.1) + burst * 3.7;
  halo(0, 0, 0.22, blue, 1.48, 0.45 + 0.075 * pulse);
  light(0, 0, 0, blue, 0.48 + 0.13 * pulse, 1.46);
  for (let i = 0; i < (lodLevel ? 4 : 14); i++) {
    const u = (t * (0.36 + 0.04 * (i % 3)) + i * 0.618) % 1;
    const a = t * 1.9 + i * 2.4 + u * 2.4;
    const r = 0.44 + 0.09 * Math.sin(u * 5 + i);
    glow(r * Math.cos(a), u * 1.17 - 0.57, r * Math.sin(a), blue, 0.087, Math.sin(u * Math.PI));
  }
}
function sacGlow(_t, charge) {
  halo(0, 0.583, 0.99, green, 0.7 + 0.65 * charge, 0.12 + 0.66 * charge);
}
export function tilt(q) {
  return (
    -0.168 * ramp(-0.09, 0, q) * (1 - ramp(0.29, 0.72, q)) + 0.076 * ramp(0.18, 0.32, q) * (1 - ramp(0.32, 0.66, q))
  );
}
export function towerPose(root, id, a, heat) {
  if (id === 'D04') {
    const core = root.getObjectByName('core');
    const height = a.actual[2] * 0.21;
    return (_b, q, t) => {
      const burst = ramp(-0.08, 0.08, q) * (1 - ramp(0.37, 1.39, q));
      core.position.y = a.sockets.core[1] + height * coreY(t);
      core.scale.setScalar(height * (1 + 0.108 * burst));
      core.rotation.y = t * 0.46 + burst * 2.15;
      emit(core, null, crystalGlow, t, burst);
    };
  }
  if (id === 'D03') {
    const tail = root.getObjectByName('sting');
    return (b, q, t) => {
      tail.rotation.order = 'YXZ';
      tail.rotation.y = b.aimYaw;
      tail.rotation.x = tilt(q);
      emit(tail, null, sacGlow, t, 1 - ramp(0.18, 0.48, q));
    };
  }
  return thrower(root, heat);
}
function thrower(root, heat) {
  const arm = root.getObjectByName('arm');
  const stone = root.getObjectByName('payload');
  const rest = stone.position.clone().sub(arm.position);
  return (b, q) => {
    root.rotation.y = b.aimYaw;
    const load = q > 1.7 && q < 3.4 ? ramp(1.22, 0.035, b.cd) : 0;
    const u = q + 1.833;
    heat.value = q > 1.7 ? load : 1 - ramp(2.65, 2.89, u);
    const pull = q > 1.7 ? load : 1;
    const swing = q > 1.7 ? 0 : ramp(1.53, 1.97, u);
    const settle = q > 1.7 ? 0 : ramp(2.22, 3.53, u);
    const kick = u > 1.97 ? 0.082 * Math.sin((u - 1.97) * 21) * Math.exp((1.97 - u) * 7) : 0;
    arm.rotation.x = (-0.151 * pull + 1.68 * swing + kick) * (1 - settle);
    stone.visible = u > 3.54;
    stone.position.copy(rest).applyQuaternion(arm.quaternion).add(arm.position);
    stone.rotation.x = arm.rotation.x;
    stone.scale.setScalar(u > 3.54 ? ramp(3.54, 3.95, u) : 1);
  };
}
