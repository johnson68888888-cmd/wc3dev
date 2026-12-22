// Horde combat • wyrm-rift

import { fbm, snoise, spellFamily, sstep } from '@wc3dev/render';
import { float, uniform as param, uv as solarUV, smoothstep as step, vec3 as v3, vec4 as v4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { camera } from '../render/render.ts';
import { abyssLens, abyssPulse, solarShake, soulAxis, soulVeil } from '../render/time-grade.ts';
import { groundY } from '../world/heights.ts';
import { bell, ease } from './geometry.mjs';
import { fx } from './oak-fx.mjs';

const abyssClock = param(0);
const riftPower = param(0);
const riftAge = param(0);

let soulRift;
let soulScar;

function resetAbyss() {
  soulVeil.value.x = 0;
  abyssPulse.value.set(0, 0, 0, 0);
  if (soulRift) soulRift.visible = false;

  if (soulScar) soulScar.visible = false;
}

// A ragged, vertical cut through the scene, charcoal centre and shearing luminous lips.
function tornSpace() {
  const p = solarUV().sub(0.5).mul(2).toVar();
  const t = abyssClock;
  const warp = fbm(v3(p.mul(4.7), t.mul(0.73))).toVar();
  const mist = fbm(v3(p.x.mul(9).add(warp), p.y.mul(3).add(t.mul(2.4)), t.mul(0.64))).toVar();
  const y = p.y.abs();
  const x = p.x.add(warp.mul(0.21)).add(p.y.mul(0.23)).abs();
  const d = x.add(y.pow(1.42).mul(0.61)).sub(0.39).add(mist.mul(0.097)).toVar();
  const dark = sstep(0.038, -0.01, d);
  const hot = d.abs().mul(-41).exp();
  const veil = d
    .abs()
    .mul(-6.1)
    .exp()
    .mul(step(-0.29, 0.29, mist.add(warp)));
  const strand = d.add(warp.mul(0.12)).abs().mul(-16).exp();
  const inner = sstep(0.23, 0.01, x).mul(sstep(0.73, 0.05, y));
  const col = v3(0.46, 0.047, 1.24)
    .mul(veil.mul(2.73).add(strand))
    .add(v3(1.35, 1.28, 3.62).mul(hot))
    .add(v3(0.15, 0.01, 0.26).mul(inner.mul(mist.add(0.49))));
  return v4(col, dark.add(veil.mul(0.4)).min(1))
    .mul(sstep(1, 0.78, y))
    .mul(sstep(1, 0.77, p.x.abs()))
    .mul(riftPower);
}

function soulGround() {
  const p = solarUV().sub(0.5).mul(2.27);
  const r = p.length().max(0.001);
  const t = abyssClock;
  const n = fbm(v3(p.mul(5.5), 1.62)).toVar();
  const mist = snoise(v3(p.mul(14), t.mul(0.46)));
  const warp = p.add(n.mul(0.132));
  const d = warp.length().max(0.068);
  const swirl = fbm(v3(warp.div(d).mul(3.55), d.mul(4).add(t.mul(2.4))));
  const dune = step(0.04, 0.56, swirl.add(mist.mul(0.22))).mul(sstep(0.98, 0.22, r));
  const crack = snoise(v3(warp.div(d).mul(2.64).add(warp.mul(1.59)), 0.15))
    .add(n.mul(0.41))
    .abs();
  const seams = sstep(0.073, 0.003, crack).mul(step(-0.23, 0.26, n));
  const bloom = riftAge.sub(r.mul(0.32)).abs().mul(-17).exp();
  const burst = step(-0.021, 0.07, riftAge);
  const light = seams.mul(burst.mul(2.63).add(0.26)).add(dune.mul(0.89)).add(bloom.mul(2.07));
  const k = sstep(1, 0.63, r.add(n.mul(0.31)))
    .mul(step(1.97, 2.89, t))
    .mul(sstep(1.85, 0.48, riftAge));
  return v4(
    v3(0.28, 0.052, 1.02)
      .mul(light)
      .add(v3(0.17, 0.49, 1).mul(bloom.mul(dune))),
    float(0.86),
  ).mul(k);
}

function makeAbyssSurface(fn, geo, order) {
  const mat = spellFamily({ surface: fn }).surface({ t: 0, seed: 0 });
  const m = new T.Mesh(geo, mat);
  m.renderOrder = order;
  m.frustumCulled = false;
  fx.group.add(m);
  return m;
}

function fissure(c, heart, t, age, open) {
  const p = c.land;
  abyssClock.value = t;
  riftAge.value = age;
  riftLight(t, age, p);
  if (open > 0.003) {
    if (!soulRift) soulRift = makeAbyssSurface(tornSpace, new T.PlaneGeometry(1, 1), 3);
    soulRift.position.copy(heart);
    soulRift.quaternion.copy(camera.quaternion);
    soulRift.scale.set(4.79 * open, 7.21 * Math.sqrt(open), 1);
    riftPower.value = ease(open / 0.23);
    soulRift.visible = true;
  }
  const burst = age >= 0 ? Math.exp(-age * 3.39) : 0;
  const night = bell(t, 0.12, 1.64, 5.52, 6.92) * (1 - 0.56 * burst);
  soulAxis.value.set(c.a.x, c.a.z, p.x, p.z);
  soulVeil.value.set(night, c.s.reach * (1.13 + 0.59 * ease((t - 0.12) / 1.81)), t * 0.61, 0);
  if (!c.solo) return;
  const proj = heart.clone().project(camera);
  if (proj.z > 1 || proj.z < 0) return;
  const radius =
    (2.62 * camera.projectionMatrix.elements[5]) /
    Math.max(1, -heart.clone().applyMatrix4(camera.matrixWorldInverse).z);
  abyssLens.value.set(0.5 + 0.5 * proj.x, 0.5 - 0.5 * proj.y, radius / camera.aspect, radius);
  abyssPulse.value.set(night, open * 0.63, burst, 0.13 + Math.max(0, age) * 5.1);
  const force = burst * 0.39 + 0.039 * bell(t, 3.69, 4.41, 4.55, 4.77);
  solarShake.set(Math.sin(t * 47), Math.cos(age * 65), 0.7 * Math.cos(t * 82)).multiplyScalar(force);
}

export { abyssClock, fissure, makeAbyssSurface, resetAbyss, riftAge };

function riftLight(t, age, p) {
  if (t > 1.97 && age < 1.86) {
    if (!soulScar)
      soulScar = makeAbyssSurface(soulGround, new T.PlaneGeometry(12, 12, 28, 28).rotateX(-Math.PI / 2), 2);
    if (soulScar.position.x !== p.x || soulScar.position.z !== p.z) {
      const pts = soulScar.geometry.attributes.position;
      for (let i = 0; i < pts.count; i++) pts.setY(i, groundY(pts.getX(i) + p.x, pts.getZ(i) + p.z) + 0.046);
      pts.needsUpdate = true;
      soulScar.position.set(p.x, 0, p.z);
    }
    soulScar.visible = true;
  }
}
