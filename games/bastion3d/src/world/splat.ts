// Ground splat map (baked on the GPU per map, read back for prop placement): r grass, g mud, b cobble / road, a macro.
import { clamp, rng, TAU } from '@wc3dev/core';
import { bakeMaterial, bakePass, bakeTarget, compileAhead, fbm } from '@wc3dev/render';
import {
  abs,
  cos,
  dot,
  Fn,
  float,
  length,
  max,
  select,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import * as THREE from 'three/webgpu';
import { battleFront, frontRoutes } from '../data/fronts.ts';
import { MAP_SIZES } from '../data/map.ts';
import { GROUND, ROADS } from '../data/terrain.ts';
import { renderer } from '../render/render.ts';
import { GU } from '../render/uniforms.ts';
import { CAMP, MAP, N } from './grid.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;

const SPLAT_N = 1024;
/** Preserve texel density on normal maps. Only expand the bake for the two oversized worlds. */
export const splatWidth = uniform(MAP_SIZES.giant + 2 * GROUND.out);
const useLanes = uniform(0);
const mask = new Uint8Array(SPLAT_N * SPLAT_N);
const laneTex = new THREE.DataTexture(mask, SPLAT_N, SPLAT_N, THREE.RedFormat);
laneTex.magFilter = laneTex.minFilter = THREE.LinearFilter;
laneTex.needsUpdate = true;

// Paint each guaranteed route once per map, using the same waypoints as the deployment preview.
function paintLanes(): void {
  const f = battleFront(MAP);
  useLanes.value = f ? 1 : 0;
  if (!f) return;
  const scale = SPLAT_N / splatWidth.value;
  const radius = (ROADS.width + ROADS.edge) * scale;
  mask.fill(0);
  for (const route of frontRoutes(MAP, f)) {
    for (let k = 1; k < route.length; k++) {
      const [x, z] = route[k - 1];
      const [u, v] = route[k];
      const steps = Math.ceil(Math.hypot(x - u, z - v) * scale * 2);
      for (let i = 0; i < steps; i++) {
        const a = SPLAT_N / 2 + (x + ((u - x) * i) / steps) * scale;
        const b = SPLAT_N / 2 + (z + ((v - z) * i) / steps) * scale;
        stampLane(a, b, radius, scale);
      }
    }
  }
  laneTex.needsUpdate = true;
}

function stampLane(a: number, b: number, radius: number, scale: number): void {
  for (let j = Math.floor(b - radius); j <= b + radius; j++)
    for (let h = Math.floor(a - radius); h <= a + radius; h++) {
      const edge = (radius - Math.hypot(h + 0.5 - a, j + 0.5 - b)) / (scale * ROADS.edge);
      const at = j * SPLAT_N + h;
      mask[at] = Math.max(mask[at], Math.min(1, edge) * 255);
    }
}
/** Per map: the roads' turn (rad), noise offset (m) and camp centre (m). */
const uTurn = uniform(0);
const uShift = uniform(new THREE.Vector2());
const uCamp = uniform(new THREE.Vector2());

const f3 = (p: V2, s: number, z: number): F => fbm(vec3(p.add(uShift).mul(s), z));

/** Winding roads from the camp out to the map edge (ROADS). */
function roads(p: V2, q: V2): F {
  let road: F = float(0);
  const half = GU.uMapHalf;
  const edge = max(abs(p.x), abs(p.y));
  const fade = smoothstep(half.sub(ROADS.fadeTo), half.add(ROADS.end), edge).oneMinus();
  for (let k = 0; k < ROADS.n; k++) {
    const a = uTurn.add(ROADS.angle + (k * Math.PI) / 2);
    const [dx, dz] = [cos(a), sin(a)];
    const along = dot(q, vec2(dx, dz));
    const perp = dot(q, vec2(dz.negate(), dx)).add(sin(along.mul(ROADS.wobbleK).add(k * 2)).mul(ROADS.wobble));
    const w = f3(p, 0.1, k).mul(ROADS.widthNoise).add(ROADS.width);
    const on = smoothstep(w, w.add(ROADS.edge), abs(perp)).oneMinus();
    road = max(road, on.mul(smoothstep(0, ROADS.from, along)).mul(fade));
  }
  return road;
}

const splat = Fn(() => {
  const p = uv().mul(splatWidth).sub(splatWidth.mul(0.5));
  const q = p.sub(uCamp);
  const g0 = smoothstep(-0.12, 0.28, f3(p, 0.03, 1).add(f3(p, 0.11, 4).mul(0.25)));
  const mud0 = smoothstep(0.28, 0.5, fbm(vec3(p.add(uShift).mul(0.04).add(11), 2)).add(f3(p, 0.2, 6).mul(0.15)));
  const d = length(q);
  const road = select(useLanes.greaterThan(0), texture(laneTex, uv()).r, roads(p, q));
  const offPlaza = smoothstep(ROADS.plaza, ROADS.plaza + ROADS.plazaEdge, d.add(f3(p, 0.25, 7).mul(ROADS.plazaNoise)));
  const cobbled = smoothstep(ROADS.cobbleFrom, ROADS.cobbleTo, d.add(f3(p, 0.2, 3).mul(ROADS.cobbleNoise)));
  const cob = max(offPlaza.oneMinus(), road.mul(cobbled.oneMinus()));
  const g = g0.mul(road.mul(-0.95).add(1)).mul(offPlaza);
  const mud = mud0.mul(cob.oneMinus()).mul(road.mul(-0.4).add(1));
  return vec4(g, mud, cob, f3(p, 0.015, 9).mul(0.5).add(0.5));
});

/** Compiled once: a new map only changes uniforms (software GL spends seconds compiling this shader). */
const splatMat = bakeMaterial(splat());
const splatRT = bakeTarget(renderer, SPLAT_N, false);
splatRT.texture.wrapS = splatRT.texture.wrapT = THREE.ClampToEdgeWrapping;
/** Splat texture; sample at (xz + splatWidth / 2) / splatWidth. */
export const splatTex = splatRT.texture;

let splatCPU: Uint8Array = new Uint8Array(SPLAT_N * SPLAT_N * 4);
// WebGPU reads rows top-down (row 0 = uv.y 0), WebGL bottom-up
const flipRows = !(renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend;

const draw = (): void => bakePass(renderer, splatRT, splatMat);
/** Asked for while the models load: the driver takes 0.4 s for this shader alone. */
const compiled = compileAhead(renderer, draw);

/** Bakes the splat map for a map seed (GU.uMapHalf set) and reads it back for splatAt. */
export async function splatBake(seed: number): Promise<void> {
  const r = rng(seed);
  uTurn.value = (r() * TAU) / 4;
  uShift.value.set((r() - 0.5) * 2000, (r() - 0.5) * 2000);
  uCamp.value.set(CAMP.x, CAMP.z);
  splatWidth.value = Math.max(N, MAP_SIZES.giant) + 2 * GROUND.out;
  paintLanes();
  await compiled;
  draw();
  splatCPU = (await renderer.readRenderTargetPixelsAsync(splatRT, 0, 0, SPLAT_N, SPLAT_N)) as Uint8Array;
}

/** Splat channel (0 grass, 1 mud, 2 cobble, 3 macro) at a world position, in [0, 1]. */
export function splatAt(x: number, z: number, ch: number): number {
  const SPLAT_W = splatWidth.value;
  const u = clamp(Math.floor(((x + SPLAT_W / 2) / SPLAT_W) * SPLAT_N), 0, SPLAT_N - 1);
  const v = clamp(Math.floor(((z + SPLAT_W / 2) / SPLAT_W) * SPLAT_N), 0, SPLAT_N - 1);
  const row = flipRows ? SPLAT_N - 1 - v : v;
  return splatCPU[(row * SPLAT_N + u) * 4 + ch] / 255;
}
