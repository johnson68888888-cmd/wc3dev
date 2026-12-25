// Horde combat • oak-fx

import { markLate } from '@wc3dev/render';
import { float, normalView, positionViewDirection, vec3 } from 'three/tsl';
import { propPools } from '../dev/woodland-props.ts';
import { WebPatch } from '../dev/woodland-web.ts';
import { HotRock } from '../fx/hot-rock.ts';
import { WoodlandFx } from '../thornwood/woodland-fx.ts';
import { groundY } from '../world/heights.ts';
import { ease, ink, vector } from './geometry.mjs';
import { SheetPool } from './oak-sheet.mjs';
import { active, arena, noise } from './stage.mjs';
import { setupStamps } from './stamps.mjs';

let fx;
let net;
let sheets;

function setupBattle() {
  if (!fx) {
    const { gob, shard, bark } = propPools();
    // The horde's acidic bile keeps the Thornwood clot normals and wetness, but catches yellow-green rim light.
    const slime = gob.mesh.material;
    const value = slime.colorNode.r.mul(1.72).add(slime.colorNode.b.mul(0.71));
    slime.colorNode = vec3(0.58, 0.91, 0.044).mul(value);
    slime.emissiveNode = vec3(0.432, 0.64, 0.041).mul(slime.emissiveNode.r.mul(2.6));
    const basalt = new HotRock({ max: 52, shade: 0.37, tinted: false, glow: (k) => vec3(3.9, 1.02, 0.053).mul(k) });
    const frost = new HotRock({
      max: 62,
      shade: 0.72,
      tinted: false,
      piece: { geo: shard.mesh.geometry.clone(), mat: shard.mesh.material },
      dress: (mat, k) => {
        const rim = normalView.dot(positionViewDirection).abs().oneMinus().pow(2);
        mat.colorNode = vec3(0.064, 0.27, 0.51).add(vec3(0.32, 0.64, 0.79).mul(rim));
        mat.emissiveNode = vec3(0.16, 0.651, 1).mul(rim.add(0.13)).mul(k);
        mat.roughnessNode = float(0.18);
      },
    });
    fx = new WoodlandFx({ gob, shard, bark, basalt, frost });
    sheets = new SheetPool(fx.time);
    fx.group.add(sheets.mesh);
    setupStamps(fx.group);
    markLate(fx.group);
    arena.add(fx.group);
    net = new WebPatch();
  }
}

function ribbon(from, to, width, rgb, k = 0, l = k) {
  const u = to.clone().sub(from);
  const length = u.length();
  if (length < 0.0008 || width <= 0) return;
  fx.ribbon(from, u.normalize(), length * 1.073, width, k, l, rgb);
}

function curve(sample, start, end, count, width, c, fade = 0, tail = 0.87) {
  if (end - start < 0.0001 || fade >= 1) return;
  let prev = sample(start);
  for (let i = 1; i <= count; i++) {
    const fraction = i / count;
    const p = sample(start + fraction * (end - start));
    const u = fade + (1 - fade) * (1 - fraction) * tail;
    ribbon(prev, p, width, c, u + ((1 - fade) * tail) / count, u);
    prev = p;
  }
}

function halo(p, r, hue, power) {
  if (power <= 0.001) return;
  fx.spark(p, 1.67 * r, 0.158 * power, hue);
  fx.spark(p, 0.57 * r, 0.69 * power, hue);
  fx.spark(p, 0.185 * r, 1.2 * power, [1, 0.83, 0.69]);
}

function debris(p, r, age, seed, wet = 0, stones = true) {
  if (age < 0 || age > 1.68) return;
  const batch = active.length > 4;
  const _life = age / 1.45;
  if (stones)
    for (let i = 0; i < (batch ? 9 : 27); i++)
      fx.toss(p, i, seed, age, r * 1.26, r * 0.54, r * 0.166 * (1 - ease((age - 0.65) / 0.61)), wet);
  for (let i = 0; i < (batch ? 9 : 22); i++) {
    const u = age / (0.63 + 0.44 * noise(i + seed));
    if (u >= 1) continue;
    const a = i * 2.399 + seed;
    const rho = r * (0.15 + noise(i + 19) * 0.62 + 0.49 * ease(u * 2.9));
    const q = p.clone().add(vector(Math.sin(a) * rho, r * (0.058 + u * u * 0.31), Math.cos(a) * rho));
    fx.dust(q, r * (0.195 + u * 0.79) * (0.7 + noise(seed + 2 * i)), seed + i, 0.027 + u * 0.97, [0.219, 0.159, 0.118]);
  }
}

function spray(p, u, forward, r, hue, seed, kind, count = 24) {
  if (u < 0 || u >= 1) return;
  const drops = kind === 'blood' || kind === 'venom';
  const ash = kind === 'feather';
  const qty = active.length > 4 ? Math.ceil(count * 0.51) : count;
  for (let i = 0; i < qty; i++) {
    const a = i * 2.399 + seed;
    const g = noise(i + seed * 71);
    const age = u * (0.78 + 0.64 * g);
    if (age >= 1) continue;
    const dir = vector(Math.sin(a), 0.26 + noise(i * 7 + seed) * 1.31, Math.cos(a))
      .addScaledVector(forward, 0.39 + 0.48 * g)
      .normalize();
    const q = p.clone().addScaledVector(dir, (0.39 + 0.95 * g) * age * r);
    q.y -= r * age * age * (ash ? 0.37 : 0.77);
    if (q.y < groundY(q.x, q.z)) continue;
    dir.y -= age * 1.49;
    dir.normalize();
    sprayImpact(ash, q, r, g, i, seed, u, age, drops, dir, kind, hue);
  }
}

export { curve, debris, fx, halo, net, ribbon, setupBattle, sheets, spray };

function sprayImpact(ash, q, r, g, i, seed, u, age, drops, dir, kind, hue) {
  if (ash) fx.leaf(q, r * (0.053 + 0.069 * g), 2 * i + 1, seed + u * 6 + i * 4, age, [0.067, 0.052, 0.093]);
  else if (drops)
    fx.fling(
      q,
      dir,
      r * (0.009 + 0.029 * g) * (1 - age),
      1.45 + g * 2.53,
      kind === 'venom' ? [0.315, 0.45, 0.031] : [0.32, 0.012, 0.015],
    );
  else {
    const b = r * (0.006 + 0.018 * g) * (1 - age);
    fx.spark(q, b * 2.69, 1.836 * (1 - age), hue);
    if (i % 3 === 0) fx.streak(q, dir, b * (5.2 + 6 * g), b * 0.96, age, ink(hue, 1.61), i + seed);
  }
}
