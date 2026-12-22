// Horde combat • stage

import { sin, smoothstep, texture, time, vec3 } from 'three/tsl';
import * as T from 'three/webgpu';
import roster from '../data/legion-tracks.json';
import { RISE } from '../data/rise.ts';
import { scene } from '../render/render.ts';
import { legionFile } from './files.ts';
import { petrify } from './petrify.mjs';
import { weave } from './weave.mjs';

const arena = scene;
const active = [];

const bossBook = Object.fromEntries(
  roster.slice(0, 4).map((u) => [u.id, Object.fromEntries(u.moves.map((m) => [m.key, m.skill]))]),
);

const sat = (x) => Math.min(1, Math.max(0, x));

const noise = (i) => {
  const x = Math.sin(12.762 * i + 8.91) * 18771;
  return x - Math.floor(x);
};

const EDGE = { F02: [1, 0.4, 0.06], F04: [1, 0.05, 0.08], F06: [0.55, 0.15, 1], F08: [0.5, 1, 0.08] };

function surface(id, base) {
  const hue = tintFor(id);
  if (!hue && !(id in RISE)) return base;
  const m = new T.MeshStandardNodeMaterial();
  m.map = base.map;
  m.normalMap = base.normalMap;
  m.normalScale.copy(base.normalScale);
  m.metalness = base.metalness;
  m.roughness = base.roughness;
  m.roughnessMap = base.roughnessMap;
  m.metalnessMap = base.metalnessMap;
  m.side = base.side;
  m.color.copy(base.color);
  if (hue) m.emissiveNode = glowOf(hue, base.map);
  if (id === 'F06') m.emissiveNode = petrify(m, m.emissiveNode);
  if (id in RISE) weave(m, 0, 1, EDGE[id], m.emissiveNode);
  return m;
}

function glowOf(hue, map) {
  const { r, g, b } = texture(map);
  const heat = sin(time.mul(2.8)).mul(0.1).add(1);
  const glow =
    hue === 'gold'
      ? vec3(1, 0.28, 0.04)
          .mul(smoothstep(0.39, 0.88, r))
          .mul(smoothstep(0.14, 0.39, r.sub(b)))
          .mul(smoothstep(0.055, 0.22, g))
      : hue === 'blood'
        ? vec3(1, 0.015, 0.008)
            .mul(smoothstep(0.29, 0.7, r))
            .mul(smoothstep(0.15, 0.38, r.sub(g)))
        : hue === 'violet'
          ? vec3(0.56, 0.075, 1)
              .mul(smoothstep(0.12, 0.44, b))
              .mul(smoothstep(0.04, 0.16, b.sub(g)))
          : hue === 'ice'
            ? vec3(0.05, 0.86, 1).mul(smoothstep(0.12, 0.42, g.sub(r)))
            : vec3(0.65, 1, 0.07)
                .mul(smoothstep(0.075, 0.35, g.sub(b)))
                .mul(smoothstep(0.16, 0.49, g));
  return glow.mul(heat).mul(hue === 'gold' ? 1.65 : 1.04);
}

function tintFor(id) {
  return {
    F01: 'gold',
    F02: 'gold',
    F03: 'blood',
    F04: 'blood',
    F05: 'violet',
    F06: 'violet',
    F07: 'acid',
    W03: 'blood',
    B01: 'gold',
    B02: 'acid',
    B04: 'gold',
    B05: 'gold',
    B06: 'ice',
    U06: 'ice',
    U04: 'blood',
    E05: 'violet',
    E06: 'violet',
  }[id];
}

function parse() {
  return legionFile('U06');
}

export { active, arena, bossBook, noise, parse, sat, surface };
