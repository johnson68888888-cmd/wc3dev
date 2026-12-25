// Tileable ground / nature patterns (TSL): rock, dirt, grass, mud, cobble, forest floor.
import { type Pattern, sstep, tileFbm, tileNoise, tileVoronoi, varyByCell } from '@wc3dev/render';
import { abs, float, max, mix, smoothstep, step, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';

type V2 = Node<'vec2'>;

const rock: Pattern = (uv: V2) => {
  const n = tileFbm(uv.mul(4), 4, 6);
  const v = tileVoronoi(uv.mul(5).add(n.mul(0.3)), vec2(5));
  const crack = smoothstep(0, 0.04, v.y).oneMinus();
  let c = vec3(0.24, 0.235, 0.22).mul(n.mul(0.35).add(0.75)).mul(v.z.mul(0.2).add(0.9));
  const lichen = smoothstep(0.35, 0.55, tileFbm(uv.mul(9).add(3), 9, 4));
  c = mix(c, vec3(0.17, 0.19, 0.1), lichen.mul(0.5));
  return {
    alb: mix(c, vec3(0.04, 0.04, 0.035), crack.mul(0.8)),
    h: n.mul(0.3).add(0.6).sub(crack.mul(0.4)),
    r: float(0.85),
  };
};

const dirt: Pattern = (uv: V2) => {
  const n = tileFbm(uv.mul(6), 6, 6);
  const n2 = tileFbm(uv.mul(24).add(5), 24, 3);
  const v = tileVoronoi(uv.mul(22), vec2(22));
  const peb = smoothstep(0.12, 0.26, v.x).oneMinus().mul(step(0.8, v.z));
  const v2 = tileVoronoi(uv.mul(60).add(3), vec2(60));
  const grit = smoothstep(0.1, 0.3, v2.x).oneMinus().mul(step(0.75, v2.z));
  let c = vec3(0.2, 0.15, 0.1).mul(n.mul(0.35).add(n2.mul(0.1)).add(0.8));
  c = mix(c, varyByCell(vec3(0.21, 0.19, 0.16), v.z, 0.4), peb);
  c = mix(c, c.mul(0.75), grit.mul(0.5));
  const h = n
    .mul(0.15)
    .add(n2.mul(0.08))
    .add(0.35)
    .add(peb.mul(v.x.mul(-2).add(1)).mul(0.45))
    .add(grit.mul(0.12));
  return { alb: c, h, r: peb.mul(-0.15).add(0.92) };
};

const grass: Pattern = (uv: V2) => {
  const n = tileFbm(uv.mul(5), 5, 5);
  // Bend the fine grain with the slope of the patch instead of laying two straight combs over the soil.
  const drift = tileNoise(uv.mul(13), vec2(13)).mul(0.013);
  const q = uv.add(vec2(drift, n.mul(0.016)));
  const b1 = tileNoise(q.mul(vec2(352, 81)), vec2(352, 81));
  const b2 = tileNoise(vec2(q.x.add(q.y), q.y.sub(q.x)).mul(vec2(238, 69)), vec2(238, 69));
  const blades = max(b1, b2).mul(0.5).add(0.5);
  const soil = smoothstep(0.15, 0.45, tileFbm(uv.mul(9).add(2), 9, 4));
  let g = mix(vec3(0.026, 0.052, 0.017), vec3(0.15, 0.212, 0.069), blades).mul(n.mul(0.45).add(0.84));
  g = mix(g, vec3(0.18, 0.16, 0.071), smoothstep(0.13, 0.54, n).mul(0.5));
  return {
    alb: mix(g, vec3(0.16, 0.12, 0.08), soil.mul(0.55)),
    h: blades.mul(soil.oneMinus()).mul(0.18).add(n.mul(0.1)).add(0.46),
    r: float(0.9),
  };
};

const mud: Pattern = (uv: V2) => {
  const n = tileFbm(uv.mul(5), 5, 6);
  const n2 = tileFbm(uv.mul(18).add(1), 18, 4);
  const wet = smoothstep(-0.05, 0.25, n);
  const track = sstep(0.08, 0, abs(tileNoise(vec2(uv.x.mul(3), uv.y).add(4), vec2(3, 1)))).mul(0.6);
  const c = mix(vec3(0.16, 0.11, 0.07), vec3(0.07, 0.05, 0.035), wet).mul(n2.mul(0.25).add(0.85));
  return { alb: c, h: wet.mul(-0.25).add(0.5).add(n2.mul(0.12)).sub(track.mul(0.2)), r: mix(0.85, 0.32, wet) };
};

const cobble: Pattern = (uv: V2) => {
  const n = tileFbm(uv.mul(6), 6, 4);
  const v = tileVoronoi(uv.mul(9).add(n.mul(0.15)), vec2(9));
  const stone = smoothstep(0.02, 0.16, v.y);
  const c = varyByCell(vec3(0.19, 0.18, 0.165), v.z, 0.35).mul(n.mul(0.3).add(0.8));
  const gap = vec3(0.09, 0.075, 0.05).mul(n.mul(0.4).add(0.8));
  const moss = smoothstep(0, 0.5, n).mul(stone.oneMinus());
  return {
    alb: mix(mix(gap, vec3(0.08, 0.1, 0.04), moss.mul(0.6)), c, stone),
    h: stone.mul(smoothstep(0, 0.3, v.y).mul(0.35).add(0.55)).add(n.mul(0.1)),
    r: mix(0.95, 0.7, stone),
  };
};

const forest: Pattern = (uv: V2) => {
  const n = tileFbm(uv.mul(5), 5, 5);
  const nd1 = tileNoise(uv.mul(vec2(160, 22)), vec2(160, 22));
  const nd2 = tileNoise(uv.mul(vec2(22, 160)).add(4), vec2(22, 160));
  const needles = smoothstep(0.2, 0.6, max(nd1, nd2));
  let c = mix(vec3(0.09, 0.06, 0.04), vec3(0.24, 0.14, 0.07), needles).mul(n.mul(0.35).add(0.8));
  c = mix(c, vec3(0.06, 0.08, 0.035), smoothstep(0.2, 0.6, n).mul(0.5));
  return { alb: c, h: needles.mul(0.3).add(n.mul(0.15)).add(0.4), r: float(0.9) };
};

const bark: Pattern = (uv: V2) => {
  const w = tileFbm(vec2(uv.x.mul(10), uv.y.mul(3)).add(2), vec2(10, 3), 3);
  const f = abs(tileNoise(vec2(uv.x.mul(10).add(w.mul(1.5)), uv.y.mul(1.5)), vec2(10, 1.5)));
  const ridge = smoothstep(0, 0.35, f);
  const fine = tileFbm(uv.mul(vec2(40, 16)), vec2(40, 16), 3);
  const c = mix(vec3(0.05, 0.04, 0.035), vec3(0.2, 0.16, 0.12), ridge).mul(fine.mul(0.3).add(0.85));
  const moss = smoothstep(0.25, 0.6, tileFbm(uv.mul(vec2(4, 2)).add(5), vec2(4, 2), 4)).mul(ridge);
  return { alb: mix(c, vec3(0.09, 0.13, 0.05), moss.mul(0.7)), h: ridge.mul(0.8).add(fine.mul(0.15)), r: float(0.85) };
};

export const GROUND_PATTERNS = { rock, bark, dirt, grass, mud, cobble, forest } as const;
