// Tileable building-material patterns (TSL): planks, timber, bark, bricks, shingles, thatch, plaster, cloth.
import { type Pattern, sstep, tileFbm, tileHash, tileNoise, tileVoronoi, varyByCell } from '@wc3dev/render';
import { abs, float, floor, fract, length, max, min, mix, mod, sin, smoothstep, step, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';

type V2 = Node<'vec2'>;

const planks: Pattern = (uv: V2) => {
  const rows = 6;
  const y = uv.y.mul(rows);
  const row = floor(y);
  const fy = fract(y);
  const x = uv.x.mul(2).add(tileHash(vec2(row, 3.1)));
  const fx = fract(x);
  const id = tileHash(vec2(row, mod(floor(x), 2)).add(7));
  const edge = smoothstep(0, 0.07, fy)
    .mul(sstep(1, 0.93, fy))
    .mul(smoothstep(0, 0.012, fx))
    .mul(sstep(1, 0.988, fx));
  const grain = tileFbm(vec2(uv.x.mul(3), uv.y.mul(rows * 8)).add(id.mul(13)), vec2(3, rows * 8), 5);
  const streak = tileNoise(vec2(uv.x.mul(2), uv.y.mul(rows * 30)).add(id.mul(5)), vec2(2, rows * 30));
  let c = varyByCell(vec3(0.3, 0.19, 0.105), id, 0.35);
  c = mix(c, vec3(0.24, 0.22, 0.2), smoothstep(0.2, 0.9, id).mul(0.35));
  c = c.mul(grain.mul(0.25).add(streak.mul(0.12)).add(0.85));
  const kv = tileVoronoi(uv.mul(vec2(4, 12)), vec2(4, 12));
  const knot = smoothstep(0, 0.09, kv.x).oneMinus().mul(step(0.85, kv.z));
  c = mix(c, c.mul(0.45), knot);
  const nd = vec2(fx.mul(0.5), fy.div(rows))
    .sub(vec2(0.02, 0.5 / rows))
    .mul(vec2(1, 2));
  const nail = smoothstep(0.012, 0.02, length(nd)).oneMinus();
  c = mix(c, vec3(0.08, 0.07, 0.065), nail);
  return {
    alb: mix(vec3(0.035, 0.025, 0.018), c, edge),
    h: edge
      .mul(grain.mul(0.18).add(streak.mul(0.06)).add(0.62))
      .sub(knot.mul(0.1))
      .add(nail.mul(0.2)),
    r: grain.mul(0.2).add(0.68).sub(nail.mul(0.4)),
  };
};

const timber: Pattern = (uv: V2) => {
  const g = tileFbm(vec2(uv.x.mul(6), uv.y), vec2(6, 1), 4);
  const s = tileNoise(vec2(uv.x.mul(48), uv.y.mul(3)), vec2(48, 3));
  const line = smoothstep(0, 0.035, abs(tileFbm(vec2(uv.x.mul(5), uv.y.mul(2)).add(3), vec2(5, 2), 3))).oneMinus();
  const crack = line.mul(smoothstep(0.2, 0.5, tileNoise(uv.mul(vec2(3, 2)).add(9), vec2(3, 2))));
  const c = vec3(0.27, 0.17, 0.095).mul(g.mul(0.35).add(s.mul(0.15)).add(0.8));
  return {
    alb: mix(c, vec3(0.03, 0.02, 0.015), crack.mul(0.9)),
    h: g.mul(0.2).add(s.mul(0.12)).add(0.6).sub(crack.mul(0.5)),
    r: g.mul(0.2).add(0.7),
  };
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

const bricks: Pattern = (uv: V2) => {
  const rows = 6;
  const y = uv.y.mul(rows);
  const row = floor(y);
  const fy = fract(y);
  const x = uv.x
    .mul(3)
    .add(tileHash(vec2(row, 1.7)).mul(0.9))
    .add(mod(row, 2).mul(0.5));
  const fx = fract(x);
  const id = tileHash(vec2(row, mod(floor(x), 3)).add(2));
  const e = min(min(fx, fx.oneMinus()).mul(rows / 3), min(fy, fy.oneMinus()));
  const n = tileFbm(uv.mul(8).add(id.mul(7)), 8, 5);
  const bevel = smoothstep(0.04, n.mul(0.1).add(0.22), e.add(n.mul(0.05)));
  const hue = vec3(tileHash(vec2(id, 4)).sub(0.5).mul(0.08).add(1), 1, tileHash(vec2(id, 9)).mul(-0.06).add(1));
  const c = varyByCell(vec3(0.29, 0.28, 0.26), id, 0.28)
    .mul(hue)
    .mul(n.mul(0.3).add(0.82));
  const chip = smoothstep(0.35, 0.6, tileFbm(uv.mul(16).add(id), 16, 3)).mul(bevel);
  const mortar = vec3(0.12, 0.11, 0.095).mul(n.mul(0.4).add(0.8));
  const moss = smoothstep(0.3, 0.7, tileFbm(uv.mul(3).add(1), 3, 4)).mul(bevel.mul(-0.6).add(1));
  const alb = mix(mix(mortar, c.mul(chip.mul(-0.35).add(1)), bevel), vec3(0.07, 0.1, 0.04), moss.mul(0.55));
  return { alb, h: bevel.mul(n.mul(0.2).add(0.7)).sub(chip.mul(0.15)), r: mix(0.95, n.mul(0.15).add(0.78), bevel) };
};

const shingles: Pattern = (uv: V2) => {
  const y = uv.y.mul(10);
  const row = floor(y);
  const fy = fract(y);
  const x = uv.x.mul(8).add(mod(row, 2).mul(0.5));
  const fx = fract(x);
  const id = tileHash(vec2(row, mod(floor(x), 8)).add(5));
  const round = length(vec2(fx.sub(0.5).mul(1.25), max(float(0.35).sub(fy), 0).mul(1.6)));
  const body = smoothstep(0.55, 0.62, round).oneMinus();
  const side = smoothstep(0, 0.04, fx).mul(sstep(1, 0.96, fx));
  const n = tileFbm(uv.mul(vec2(16, 20)).add(id.mul(3)), vec2(16, 20), 4);
  const dirt = smoothstep(0.1, 0.6, tileFbm(uv.mul(3).add(4), 3, 4));
  const c = mix(
    varyByCell(vec3(0.34, 0.12, 0.07), id, 0.3).mul(n.mul(0.3).add(0.8)),
    vec3(0.1, 0.1, 0.07),
    dirt.mul(0.5),
  );
  const lap = smoothstep(0, 1, fy);
  const bs = body.mul(side);
  return {
    alb: mix(vec3(0.03, 0.015, 0.01), c.mul(lap.mul(0.45).add(0.65)), bs),
    h: bs.mul(lap.mul(0.6).add(n.mul(0.1)).add(0.25)),
    r: n.mul(0.25).add(0.62),
  };
};

const thatch: Pattern = (uv: V2) => {
  const rows = 5;
  const y = uv.y.mul(rows);
  const s1 = tileNoise(vec2(uv.x.mul(90), y.mul(1.2).add(floor(y).mul(3))), vec2(90, rows * 1.2));
  const s2 = tileNoise(vec2(uv.x.mul(45).add(7), y.mul(0.8)), vec2(45, rows * 0.8));
  const strands = s1.mul(0.35).add(s2.mul(0.3)).add(0.5);
  const layer = smoothstep(0, 0.85, fract(y));
  const n = tileFbm(uv.mul(6), 6, 4);
  let c = mix(vec3(0.2, 0.15, 0.07), vec3(0.42, 0.34, 0.18), strands).mul(n.mul(0.35).add(0.75));
  c = mix(c, vec3(0.16, 0.16, 0.13), smoothstep(0.1, 0.5, n).mul(0.4));
  return { alb: c.mul(layer.mul(0.5).add(0.55)), h: layer.mul(0.55).add(strands.mul(0.35)), r: float(0.95) };
};

const plaster: Pattern = (uv: V2) => {
  const n = tileFbm(uv.mul(4), 4, 6);
  const n2 = tileFbm(uv.mul(12).add(3), 12, 4);
  let c = vec3(0.56, 0.51, 0.42).mul(n.mul(0.18).add(n2.mul(0.06)).add(0.88));
  const stain = smoothstep(0, 0.7, tileFbm(vec2(uv.x.mul(6), uv.y.mul(1.5)).add(9), vec2(6, 1.5), 4)).mul(
    uv.y.oneMinus(),
  );
  c = mix(c, vec3(0.2, 0.18, 0.13), stain.mul(0.5));
  const v = tileVoronoi(uv.mul(7), vec2(7));
  const crack = smoothstep(0, 0.025, v.y)
    .oneMinus()
    .mul(smoothstep(0.35, 0.6, tileFbm(uv.mul(5).add(2), 5, 3)));
  const hole = smoothstep(0.42, 0.47, tileFbm(uv.mul(3).add(11), 3, 5));
  const by = uv.y.mul(20);
  const brow = floor(by);
  const bx = uv.x.mul(10).add(mod(brow, 2).mul(0.5));
  const be = min(min(fract(bx), fract(bx).oneMinus()).mul(2), min(fract(by), fract(by).oneMinus()));
  const bm = smoothstep(0.05, 0.15, be);
  const brick = varyByCell(vec3(0.3, 0.13, 0.08), tileHash(vec2(floor(bx), brow)), 0.3).mul(bm);
  return {
    alb: mix(mix(c, c.mul(0.4), crack), brick, hole),
    h: mix(n2.mul(0.08).add(0.75).sub(crack.mul(0.3)), bm.mul(0.3), hole),
    r: float(0.92),
  };
};

/** Plain weave in a light neutral colour: the material layer's tint makes it banner cloth or burlap. */
const cloth: Pattern = (uv: V2) => {
  const threads = 48;
  const w = uv.mul(threads);
  const cell = floor(w);
  const f = fract(w);
  // each crossing shows the warp or the weft on top, alternating like a checkerboard
  const warpUp = mod(cell.x.add(cell.y), 2);
  const warp = sin(f.x.mul(Math.PI)).mul(sin(f.y.mul(Math.PI)).mul(0.3).add(0.7));
  const weft = sin(f.y.mul(Math.PI)).mul(sin(f.x.mul(Math.PI)).mul(0.3).add(0.7));
  const h = mix(weft, warp, warpUp);
  const slub = tileNoise(vec2(uv.x.mul(6), uv.y.mul(threads)), vec2(6, threads));
  const n = tileFbm(uv.mul(5), 5, 4);
  const c = vec3(0.62, 0.6, 0.56)
    .mul(h.mul(0.25).add(0.75))
    .mul(n.mul(0.45).add(slub.mul(0.12)).add(0.75));
  return { alb: c, h: h.mul(0.6).add(n.mul(0.15)), r: float(0.95) };
};

export const BUILD_PATTERNS = { planks, timber, bark, bricks, shingles, thatch, plaster, cloth } as const;
