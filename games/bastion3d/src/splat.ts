// Ground splat map (baked once on the GPU, read back for prop placement): r grass, g mud, b cobble / road, a macro.
import { clamp } from '@wc3dev/core';
import { bakePass, bakeTarget, fbm, sstep } from '@wc3dev/render';
import { abs, dot, Fn, float, length, max, sin, smoothstep, uv, vec2, vec3, vec4 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import { ROADS } from './data/terrain.ts';
import { renderer } from './render.ts';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;

const SPLAT_N = 1024;
/** World size covered by the splat map (centred on the camp). */
export const SPLAT_W = 480;

const f3 = (p: V2, s: number, z: number): F => fbm(vec3(p.mul(s), z));

/** Winding roads from the camp out to the map edge (ROADS). */
function roads(p: V2): F {
  let road: F = float(0);
  for (let k = 0; k < ROADS.n; k++) {
    const a = ROADS.angle + (k * Math.PI) / 2;
    const [dx, dz] = [Math.cos(a), Math.sin(a)];
    const along = dot(p, vec2(dx, dz));
    const perp = dot(p, vec2(-dz, dx)).add(sin(along.mul(ROADS.wobbleK).add(k * 2)).mul(ROADS.wobble));
    const w = f3(p, 0.1, k).mul(ROADS.widthNoise).add(ROADS.width);
    const on = smoothstep(w, w.add(ROADS.edge), abs(perp)).oneMinus();
    road = max(road, on.mul(smoothstep(0, ROADS.from, along)).mul(sstep(ROADS.end, ROADS.fadeTo, along)));
  }
  return road;
}

const splat = Fn(() => {
  const p = uv()
    .mul(SPLAT_W)
    .sub(SPLAT_W / 2);
  const g0 = smoothstep(-0.12, 0.28, f3(p, 0.03, 1).add(f3(p, 0.11, 4).mul(0.25)));
  const mud0 = smoothstep(0.28, 0.5, fbm(vec3(p.mul(0.04).add(11), 2)).add(f3(p, 0.2, 6).mul(0.15)));
  const d = length(p);
  const road = roads(p);
  const offPlaza = smoothstep(ROADS.plaza, ROADS.plaza + ROADS.plazaEdge, d.add(f3(p, 0.25, 7).mul(ROADS.plazaNoise)));
  const cobbled = smoothstep(ROADS.cobbleFrom, ROADS.cobbleTo, d.add(f3(p, 0.2, 3).mul(ROADS.cobbleNoise)));
  const cob = max(offPlaza.oneMinus(), road.mul(cobbled.oneMinus()));
  const g = g0.mul(road.mul(-0.95).add(1)).mul(offPlaza);
  const mud = mud0.mul(cob.oneMinus()).mul(road.mul(-0.4).add(1));
  return vec4(g, mud, cob, f3(p, 0.015, 9).mul(0.5).add(0.5));
});

const splatRT = bakeTarget(renderer, SPLAT_N, false);
splatRT.texture.wrapS = splatRT.texture.wrapT = THREE.ClampToEdgeWrapping;
bakePass(renderer, splatRT, splat());
/** Splat texture; sample at (xz + SPLAT_W / 2) / SPLAT_W. */
export const splatTex = splatRT.texture;

const splatCPU = (await renderer.readRenderTargetPixelsAsync(splatRT, 0, 0, SPLAT_N, SPLAT_N)) as Uint8Array;
// WebGPU reads rows top-down (row 0 = uv.y 0), WebGL bottom-up
const flipRows = !(renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend;

/** Splat channel (0 grass, 1 mud, 2 cobble, 3 macro) at a world position, in [0, 1]. */
export function splatAt(x: number, z: number, ch: number): number {
  const u = clamp(Math.floor(((x + SPLAT_W / 2) / SPLAT_W) * SPLAT_N), 0, SPLAT_N - 1);
  const v = clamp(Math.floor(((z + SPLAT_W / 2) / SPLAT_W) * SPLAT_N), 0, SPLAT_N - 1);
  const row = flipRows ? SPLAT_N - 1 - v : v;
  return splatCPU[(row * SPLAT_N + u) * 4 + ch] / 255;
}
