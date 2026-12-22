// Horde combat • silk-surface

import { fbm, snoise, sstep } from '@wc3dev/render';
import {
  attribute,
  float,
  uniform as param,
  sin,
  uv as solarUV,
  smoothstep as step,
  vec3 as v3,
  vec4 as v4,
} from 'three/tsl';
import * as T from 'three/webgpu';
import { silkVeil } from '../render/time-grade.ts';
import { groundY } from '../world/heights.ts';
import { vector } from './geometry.mjs';
import { fx, halo } from './oak-fx.mjs';
import { SheetPool } from './oak-sheet.mjs';
import { sat } from './stage.mjs';
import { makeAbyssSurface } from './wyrm-rift.mjs';

let silkStain;

const silkClock = param(0);
const silkTear = param(0);

const ichor = [0.88, 0.008, 0.045];
const spun = [0.55, 0.146, 0.094];
const vein = [0.28, 0.009, 0.02];

function resetPrison() {
  silkVeil.value.x = 0;

  if (silkStain) silkStain.visible = false;
}

function silkInk(t) {
  const a = attribute('aAt', 'vec4');
  const b = attribute('aInk', 'vec4');
  const f = a.x;
  const v = a.y;
  const seed = a.w;
  const x = v.mul(2).sub(1);
  const glint = f.mul(29).sub(t.mul(13)).add(seed).sin();
  const cord = sstep(1, 0.62, x.abs());
  const spine = x.sub(glint.mul(0.23)).abs().mul(-6).exp();
  const sparkle = glint.mul(0.5).add(0.5).pow(5);
  const rim = v3(1.19, 0.54, 0.44).mul(spine.mul(sparkle.mul(0.93).add(0.11)));
  const fibre = v4(b.rgb.mul(spine.mul(1.02).add(0.46)).add(rim), float(0.86)).mul(cord);
  const y = a.z.sub(2).add(v).div(12);
  const warp = f
    .mul(18.84956)
    .add(y.mul(7.2))
    .sin()
    .mul(1.62)
    .add(f.mul(31.4159).add(y.mul(12.1)).cos().mul(0.85));
  const left = f.mul(25.13274).add(y.mul(78)).add(warp).sin().abs();
  const right = f.mul(18.84956).sub(y.mul(53)).add(warp).sin().abs();
  const gauze = left.min(right).mul(-5.4).exp();
  const pulse = sin(t.mul(12).add(seed).sub(y.mul(5)))
    .mul(0.5)
    .add(0.5)
    .pow(3);
  const light = f.mul(6.28318).add(seed).cos().mul(0.35).add(0.65);
  const skin = v3(0.047, 0.0005, 0.006).add(v3(0.76, 0.005, 0.024).mul(pulse.mul(0.47).add(0.09)).mul(light));
  const net = v4(skin.add(v3(0.61, 0.156, 0.105).mul(gauze.mul(light))), gauze.mul(0.51).add(0.36));
  return a.z.greaterThan(1).select(net, fibre).mul(b.w.oneMinus());
}

function threadPath(path, w, hue, life, j, n = 14) {
  if (life < 0.006) return;
  silkPool.plume(0, j, 1 - sat(life), hue, n, path, (f) => w * (0.67 + 0.33 * Math.sin(f * Math.PI)));
}

function wrapVictim(p, i, t, strength, press) {
  const seed = i * 4.7;
  const beat = Math.sin(t * 12 + seed);
  const point = (a, v) => {
    const s = Math.sin(Math.PI * v);
    const r =
      (0.056 + 0.54 * s ** 0.65) * (1 + 0.072 * Math.sin(a * 3 + v * 11 + seed)) * (1 + 0.043 * beat - 0.13 * press);
    return p.clone().add(vector(Math.cos(a) * r, (v - 0.5) * (2.38 + 0.21 * press), Math.sin(a) * r));
  };
  for (let k = 0; k < 12; k++) {
    const v = k / 12;
    silkPool.strip(2 + k, seed, 1 - strength, ichor, 20, (f) => [
      point(f * 6.283185, v),
      point(f * 6.283185, v + 1 / 12),
    ]);
  }
  for (let j = 0; j < 3; j++) {
    const line = (f) => point(seed + j * 1.66 + f * (j % 2 ? -14 : 17), f);
    threadPath(line, 0.036 + 0.047 * press, j % 2 ? spun : ichor, strength, j, 36);
  }
  halo(p, 0.91, ichor, (0.34 + 0.28 * beat) * strength);
}

// The discoloured ground remains attached to the impact site while the suspended prey moves.
function stainInk() {
  const v = solarUV().sub(0.5).mul(2);
  const r = v.length().max(0.001);
  const t = silkClock;
  const n = fbm(v3(v.mul(6.77), 0.72)).toVar();
  const cut = snoise(v3(v.div(r).mul(4.71).add(n.mul(0.7)), 0.16)).abs();
  const strand = sstep(0.095, 0.008, cut).mul(step(-0.22, 0.22, n));
  const shade = sstep(0.94, 0.41, r.add(n.mul(0.27)));
  const creep = sstep(0.11, -0.02, r.sub(step(0.31, 1.76, t)).add(n.mul(0.152)));
  const wet = step(0.06, 0.51, n).mul(0.75).add(0.15);
  const flare = silkTear.sub(r.mul(0.34)).abs().mul(-14).exp();
  const colour = v3(0.164, 0.001, 0.009)
    .mul(wet)
    .add(v3(0.79, 0.015, 0.026).mul(strand.mul(0.67).add(flare.mul(wet).mul(2.8))));
  return v4(colour, float(0.74))
    .mul(shade)
    .mul(creep)
    .mul(sstep(5.96, 4.96, t));
}

function stainAt(p, t, age) {
  if (!silkStain) silkStain = makeAbyssSurface(stainInk, new T.PlaneGeometry(9, 9, 28, 28).rotateX(-Math.PI / 2), 2);
  silkClock.value = t;
  silkTear.value = age;
  if (silkStain.position.x !== p.x || silkStain.position.z !== p.z) {
    const pts = silkStain.geometry.attributes.position;
    for (let i = 0; i < pts.count; i++) pts.setY(i, groundY(pts.getX(i) + p.x, pts.getZ(i) + p.z) + 0.052);
    pts.needsUpdate = true;
    silkStain.position.set(p.x, 0, p.z);
  }
  silkStain.visible = true;
}

let silkPool;

function initSilk() {
  if (!silkPool) {
    silkPool = new SheetPool(silkClock, 8800, silkInk);
    silkPool.mesh.renderOrder = 7;
    fx.group.add(silkPool.mesh);
  }
}

export { ichor, initSilk, resetPrison, silkPool, spun, stainAt, threadPath, vein, wrapVictim };
