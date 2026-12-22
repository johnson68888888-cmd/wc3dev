// Horde combat • eclipse-sky

import { fbm, snoise, spellFamily, sstep } from '@wc3dev/render';
import {
  float,
  normalView,
  uniform as param,
  positionViewDirection,
  uv as solarUV,
  positionWorld as solarWorld,
  positionLocal as solidPosition,
  smoothstep as step,
  vec3 as v3,
  vec4 as v4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { camera } from '../render/render.ts';
import { solarShake, sunVeil } from '../render/time-grade.ts';
import { ease, ink, vector } from './geometry.mjs';
import { GOLD } from './oak-aura.mjs';
import { curve, fx, sheets } from './oak-fx.mjs';
import { TONGUE } from './oak-sheet.mjs';
import { active, noise } from './stage.mjs';

let eclipseSky;

const solarClock = param(0);
const solarSplit = param(0);
const solarGain = param(0);

function coronaInk() {
  const t = solarClock;
  const p = solarUV().sub(0.5).mul(3.9).toVar();
  const r = p.length().max(0.001).toVar();
  const n = p.div(r);
  const curl = fbm(v3(p.mul(3.8), t.mul(0.55))).toVar();
  const wind = n.mul(8).add(p.mul(1.7)).add(curl.mul(1.28));
  const hot = fbm(v3(wind, r.mul(3.8).sub(t.mul(2.7)))).toVar();
  const ash = snoise(v3(p.mul(34).add(hot.mul(3)), t.mul(1.25))).toVar();
  const dist = r.sub(1).add(hot.mul(0.043)).add(ash.mul(0.009)).toVar();
  const outer = dist.max(0);
  const edge = dist.abs().mul(-42).exp().toVar();
  const field = hot.mul(0.74).add(curl.mul(0.65)).add(ash.mul(0.105)).toVar();
  const flare = step(-0.33, 0.34, field.sub(outer.mul(0.84))).mul(outer.mul(-3.9).exp());
  const plasma = flare
    .mul(2.35)
    .add(outer.mul(-8).exp().mul(0.44))
    .mul(step(-0.047, 0.021, dist));
  const crust = step(-0.12, 0.34, field).mul(step(0.33, 1, r));
  const fog = outer
    .mul(-3.4)
    .exp()
    .mul(step(0.97, 1.12, r))
    .mul(sstep(1.91, 1.37, r));
  const cracks = fbm(v3(p.mul(3.5), 0.51))
    .abs()
    .add(ash.mul(0.017));
  const tear = solarSplit.mul(1.05).sub(cracks).sub(r.mul(0.23));
  const fracture = tear
    .abs()
    .mul(-39)
    .exp()
    .mul(step(0.001, 0.155, solarSplit));
  const radiance = v3(1.62, 0.17, 0.012)
    .mul(plasma)
    .add(v3(3.8, 1.73, 0.31).mul(edge))
    .add(v3(0.095, 0.006, 0.001).mul(crust))
    .add(v3(0.66, 0.075, 0.004).mul(fog))
    .add(v3(3, 1.19, 0.19).mul(fracture.mul(sstep(1.12, 0.94, r))));
  const body = sstep(0.025, -0.015, dist).add(flare.mul(0.57)).min(1);
  return v4(radiance, body).mul(
    solarGain.mul(sstep(0.075, -0.02, tear.mul(sstep(1.42, 0.98, r)))).mul(sstep(1.92, 1.57, r)),
  );
}

function makeSky() {
  const mat = spellFamily({ sun: coronaInk }).sun({ t: 0, seed: 0 });
  mat.polygonOffset = false;
  const mesh = new T.Mesh(new T.PlaneGeometry(3.9, 3.9), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = 1;
  fx.group.add(mesh);
  return mesh;
}

function resetEclipse() {
  sunVeil.value.x = 0;
  solarShake.set(0, 0, 0);
  if (eclipseSky) eclipseSky.visible = false;

  for (const actor of active) if (actor.echo) actor.echo.visible = false;
}

function crownSky(center, r, t, age, charge, solo) {
  if (!eclipseSky) eclipseSky = makeSky();
  const sky = eclipseSky;
  sky.visible = true;
  sky.position.copy(center);
  sky.scale.setScalar(r);
  sky.quaternion.copy(camera.quaternion);
  solarClock.value = t;
  solarSplit.value = ease((age - 0.12) / 0.93);
  solarGain.value = charge;
  const ray = (a, rho, depth = 0) =>
    vector(Math.sin(a) * rho, Math.cos(a) * rho, depth)
      .applyQuaternion(sky.quaternion)
      .add(center);
  // Arches of plasma leave the limb, turn over and fall back. Each footpoint drifts.
  for (let i = 0; i < (solo ? 13 : 5); i++) {
    const u = (noise(i + 35) + t * (0.32 + 0.23 * noise(i + 92))) % 1;
    const alpha = Math.sin(u * Math.PI) * charge;
    const a = i * 2.399 + t * 0.16 + 0.34 * noise(i);
    const span = 0.26 + noise(i + 52) * 0.65;
    const h = 0.12 + 0.49 * noise(i + 71) ** 2;
    const arc = (f) => {
      const s = Math.sin(Math.PI * f);
      const angle = a + span * (f - 0.5) + 0.14 * s * Math.sin(4 * u + i);
      return ray(angle, r * (0.986 + s * (h * alpha + 0.037 * Math.sin(f * 11 + i + t * 5))), 0.23 * s);
    };
    sheets.plume(
      TONGUE,
      i,
      u,
      ink([1, 0.194, 0.019], alpha * 1.82),
      12,
      arc,
      (f) => r * (0.039 + 0.087 * Math.sin(f * Math.PI)),
    );
    curve(arc, 0.04, 0.96, 13, 0.035, ink(GOLD, alpha * 0.94), 0, 0.37);
    fx.spark(arc(u), 0.137, alpha, GOLD);
  }
}

// Use the very same decimated W03 geometry, growing the incandescent shell about its real striking edge.
function sunHammer(actor, edge, power) {
  if (!actor.weapon || power < 0.005) return;
  if (!actor.echo) {
    const strength = param(0);
    const head = param(vector());
    const mat = spellFamily({
      hammer: () => {
        const rim = normalView.dot(positionViewDirection).abs().oneMinus().pow(2.4);
        const fire = fbm(solidPosition.mul(7.2).add(solarClock.mul(2.1)));
        const k = step(-0.16, 0.42, fire).mul(0.45).add(rim.mul(1.41));
        return v4(
          v3(1.5, 0.39, 0.047)
            .mul(k)
            .add(v3(1, 0.85, 0.43).mul(rim.pow(3))),
          float(0.22),
        ).mul(strength.mul(sstep(3.55, 1.94, solarWorld.distance(head))));
      },
    }).hammer({ t: 0, seed: 0 });
    mat.side = T.FrontSide;
    mat.polygonOffset = false;
    const mesh = new T.Mesh(actor.weapon.geometry, mat);
    mesh.matrixAutoUpdate = false;
    mesh.frustumCulled = false;
    mesh.renderOrder = 4;
    mesh.userData.head = head;
    mesh.userData.power = strength;
    actor.echo = mesh;
    fx.group.add(mesh);
  }
  const echo = actor.echo;
  const k = 1 + power * 0.91;
  echo.userData.head.value.copy(edge);
  echo.userData.power.value = power;
  echo.visible = true;
  echo.matrix
    .makeScale(k, k, k)
    .setPosition(edge.clone().multiplyScalar(1 - k))
    .multiply(actor.weapon.matrixWorld);
  echo.matrixWorldNeedsUpdate = true;
}

export { crownSky, resetEclipse, sunHammer };
