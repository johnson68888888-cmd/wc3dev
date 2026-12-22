// Horde combat • wyrm-core

import { fbm, sstep } from '@wc3dev/render';
import { uniform as param, uv as solarUV, smoothstep as step, vec3 as v3, vec4 as v4 } from 'three/tsl';
import * as T from 'three/webgpu';
import { camera } from '../render/render.ts';
import { bell, ink, vector } from './geometry.mjs';
import { fx, sheets } from './oak-fx.mjs';
import { BREATH } from './oak-sheet.mjs';
import { noise, sat } from './stage.mjs';
import { soulCharge, soulCount, soulFlight } from './timing.mjs';
import { abyssClock, makeAbyssSurface, riftAge } from './wyrm-rift.mjs';
import { looseSouls } from './wyrm-souls.mjs';

const coreMass = param(0);
const coreCrush = param(0);

let soulOrb;
let rupture;

// Project a rolling shell with a concave funnel at its centre. Strands dive towards the pupil.
function orbInk() {
  const p = solarUV().sub(0.5).mul(3.38).toVar();
  const t = abyssClock;
  const r = p.length().max(0.001).toVar();
  const n = p.div(r);
  const z = r.mul(r).oneMinus().max(0.001).sqrt();
  const twist = r.mul(2.4).add(t.mul(2.84)).add(z.mul(0.38));
  const tangent = v3(n.y.negate(), n.x, 0);
  const flow = v3(n, 0).mul(twist.cos()).add(tangent.mul(twist.sin())).toVar();
  const eddy = fbm(flow.mul(2.32).add(v3(p.mul(1.85), r.mul(5).add(t.mul(3.9))))).toVar();
  const vein = fbm(
    flow
      .mul(5.31)
      .add(v3(p.mul(4.6), z.mul(2.4).sub(t.mul(5.7))))
      .add(eddy.mul(1.63)),
  ).toVar();
  const clouds = fbm(v3(p.mul(4.9), t.mul(2.75))).toVar();
  const d = r.sub(1).add(clouds.mul(0.127)).add(vein.mul(0.026)).toVar();
  const rim = d.abs().mul(-23).exp();
  const halo = d.abs().mul(-4.9).exp();
  const shell = sstep(0.014, -0.037, d);
  const sparks = step(0.07, 0.45, vein.add(eddy.mul(0.8)));
  const iris = step(0.09, 0.61, r.add(eddy.mul(0.18)));
  const stream = vein
    .add(eddy.mul(0.63))
    .abs()
    .mul(-19)
    .exp()
    .mul(step(-0.2, 0.31, eddy));
  const hot = stream.mul(1.46).add(sparks.mul(0.59)).mul(shell).mul(iris);
  const haze = halo.mul(step(-0.25, 0.45, clouds.add(vein.mul(0.48)))).mul(1.03);
  const pupil = r.add(eddy.mul(0.062)).sub(0.27).abs().mul(-24).exp();
  const c = v3(0.023, 0.004, 0.108)
    .mul(shell)
    .add(v3(0.18, 0.052, 0.65).mul(iris.mul(shell).mul(step(-0.37, 0.42, eddy))))
    .add(v3(0.085, 0.86, 1.81).mul(hot.mul(step(-0.5, 0.13, clouds))))
    .add(v3(0.69, 0.13, 1.66).mul(haze.add(pupil)))
    .add(v3(0.72, 1.54, 3.3).mul(rim.mul(sparks.add(0.18))))
    .add(v3(1.82, 0.93, 3).mul(coreCrush.mul(shell)));
  return v4(c, shell.add(haze.mul(0.37)).min(1))
    .mul(sstep(1.67, 1.33, r))
    .mul(coreMass.mul(0.34).add(0.66));
}

// Flash tears into uneven radial fans. Their trailing dark gas clears before the fragments land.
function ruptureInk() {
  const p = solarUV().sub(0.5).mul(2);
  const r = p.length().max(0.001).toVar();
  const f = riftAge.div(0.46).clamp(0, 1);
  const n = p.div(r);
  const rays = fbm(v3(n.mul(12), 1.26)).toVar();
  const torn = fbm(v3(p.mul(9), f.mul(2))).toVar();
  const edge = f.oneMinus().pow(3).oneMinus().mul(0.69).add(0.15);
  const d = r.sub(edge).add(torn.mul(0.116)).add(rays.mul(0.08));
  const lobes = step(-0.1, 0.48, rays.add(torn.mul(0.48)));
  const fire = d.abs().mul(-24).exp().mul(lobes);
  const fan = step(0.03, 0.48, rays)
    .mul(sstep(0.03, -0.24, d))
    .mul(r.mul(-3).exp());
  const flash = r.mul(-6).exp().mul(f.mul(-14).exp());
  const glow = v3(1.21, 0.23, 2.33)
    .mul(fire.mul(2.9))
    .add(v3(0.36, 0.72, 1.65).mul(fan.mul(6)))
    .add(v3(12, 11, 20).mul(flash));
  return v4(glow, fire.mul(0.48).add(flash))
    .mul(step(-0.435, -0.19, p.y.add(torn.mul(0.055))))
    .mul(sstep(1, 0.76, r))
    .mul(f.oneMinus().pow(2));
}

function feedCore(c, t, heart, age) {
  const { radius, feed, crush } = soulCharge(c.s, t);
  ruptureAt(age, heart);
  if (radius <= 0.008) return;
  if (!soulOrb) soulOrb = makeAbyssSurface(orbInk, new T.PlaneGeometry(3.38, 3.38), 8);
  coreMass.value = feed;
  coreCrush.value = crush;
  soulOrb.visible = true;
  soulOrb.scale.setScalar(radius);
  soulOrb.position.copy(heart);
  soulOrb.quaternion.copy(camera.quaternion);
  fx.light(heart, 0x6854fc, 24 * radius * radius, 8.9);
  if (t < c.s.drawAt - 0.05) return;
  const step = c.solo ? 1 : 3;
  for (let j = 0; j < soulCount; j += step) {
    const { start, duration } = soulFlight(c.s, j);
    const u = (t - start) / duration;
    if (u <= 0 || u >= 1.07) continue;
    const seed = noise(j + 118);
    const angle = j * 2.399 + seed * 0.86;
    const range = c.s.reach * (0.68 + 0.32 * noise(j + 71));
    const lift = 0.57 + seed * 2.79;
    const trace = (k) => {
      const d = 1 - k * k;
      const a = angle + k * (0.51 + noise(j + 23) * 1.14);
      const v = heart.clone().add(vector(Math.cos(a) * range * d, 0, Math.sin(a) * range * d));
      v.y -= (heart.y - c.land.y - 0.15) * (1 - k) ** 2;
      v.y += lift * Math.sin(k * Math.PI);
      return v;
    };
    const path = (f) => trace(sat(u - f * 0.39));
    const head = path(0);
    const power = bell(u, 0, 0.16, 0.81, 1.07);
    const size = power * (0.105 + 0.23 * seed);
    const hue = j % 4 === 0 ? [0.52, 0.21, 1.39] : [0.097, 0.68, 1.13];
    sheets.plume(BREATH, j, 0.19, ink(hue, 0.94 * power), 10, path, (f) => size * (1.35 - f));
    fx.spark(head, size, 1.61 * power, hue);
    // Each fourth trail carries a struggling silhouette. Reuse a slot only after its last flight.
    soulFigure(c, j, angle, u, seed, head);
    if (j % 3 === 0) fx.vapour(path(0.49), size * 1.81, j, 0.39, [0.077, 0.21, 0.46]);
  }
}

export { feedCore, rupture, soulOrb };

function poseLostSoul(height, model, head, u, c, angle, tilt, mixer, take, seed) {
  const scale = height / model.userData.rigHeight;
  model.visible = true;
  model.position.copy(head);
  model.rotation.set(-0.36 - 0.5 * u, c.a.turn + 1.82 + Math.sin(angle), tilt, 'YXZ');
  model.scale.set(scale, scale * (1.07 + 0.49 * u), scale);
  mixer.setTime(take * (0.19 + 0.54 * u + 0.11 * seed));
  model.updateMatrixWorld(true);
}

function soulFigure(c, j, angle, u, seed, head) {
  if (c.solo && j % 4 === 1 && looseSouls.length) {
    const { model, mixer, duration: take } = looseSouls[(j >> 2) % looseSouls.length];
    const tilt = 0.62 * Math.sin(angle) + 0.4 * Math.sin(7 * u);
    const height = (0.98 + 0.59 * seed) * bell(u, 0, 0.18, 0.68, 0.91);
    if (height < 0.03) return;
    poseLostSoul(height, model, head, u, c, angle, tilt, mixer, take, seed);
  }
}

function ruptureAt(age, heart) {
  if (age >= 0 && age < 0.46) {
    if (!rupture) rupture = makeAbyssSurface(ruptureInk, new T.PlaneGeometry(17, 17), 9);
    rupture.visible = true;
    rupture.position.copy(heart);
    rupture.quaternion.copy(camera.quaternion);
  }
}
