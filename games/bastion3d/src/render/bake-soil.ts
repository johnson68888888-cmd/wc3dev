// Tileable ground of the five neutral domains (TSL): cracked cinder with embers, leaf mould over roots, a drowned
// seabed, worn marble flags, and star-inlaid slate. What is far brighter in one colour than in the others glows
// (world/ground.ts).
import { type Pattern, sstep, tileFbm, tileNoise, tileVoronoi, varyByCell } from '@wc3dev/render';
import { abs, float, floor, fract, max, min, mix, mod, smoothstep, step, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';

type V2 = Node<'vec2'>;
type F = Node<'float'>;

const cinder: Pattern = (uv: V2) => {
  const n = tileFbm(uv.mul(5), 5, 6);
  const fine = tileFbm(uv.mul(30).add(2), 30, 3);
  const bent = uv.add(vec2(n, tileFbm(uv.mul(5).add(7), 5, 4)).mul(0.035));
  const plate = tileVoronoi(bent.mul(6), vec2(6));
  const small = tileVoronoi(bent.mul(17).add(4), vec2(17));
  const wide = smoothstep(0.015, 0.11, plate.y).oneMinus();
  const thin = smoothstep(0, 0.06, small.y).oneMinus().mul(0.5);
  // only some of the wide cracks are still alight
  const alight = smoothstep(0.08, 0.32, tileFbm(uv.mul(3).add(9), 3, 3));
  const vein = smoothstep(0.004, 0.05, plate.y).oneMinus().mul(alight);
  const ash = smoothstep(0.05, 0.4, tileFbm(uv.mul(4).add(5), 4, 5));
  let c = varyByCell(vec3(0.062, 0.054, 0.052), plate.z, 0.3).mul(n.mul(0.5).add(fine.mul(0.3)).add(1));
  c = mix(c, vec3(0.15, 0.13, 0.12), ash.mul(0.55));
  c = mix(c, vec3(0.018, 0.014, 0.013), max(wide, thin).mul(0.85));
  c = mix(c, mix(vec3(0.42, 0.045, 0.006), vec3(1, 0.34, 0.05), vein), vein);
  const h = n.mul(0.2).add(fine.mul(0.1)).add(0.6).sub(wide.mul(0.45)).sub(thin.mul(0.25));
  return { alb: c, h, r: mix(0.9, 0.6, plate.z.mul(ash.oneMinus())) };
};

const mould: Pattern = (uv: V2) => {
  const n = tileFbm(uv.mul(4), 4, 6);
  const n2 = tileFbm(uv.mul(20).add(3), 20, 3);
  const leaf = tileVoronoi(uv.mul(vec2(46, 24)).add(n.mul(2)), vec2(46, 24));
  const over = tileVoronoi(uv.mul(vec2(22, 48)).add(n.mul(3)).add(11), vec2(22, 48));
  const lies = smoothstep(0.2, 0.42, over.x).oneMinus().mul(step(0.55, over.z));
  const moss = smoothstep(0, 0.32, tileFbm(uv.mul(3).add(6), 3, 5));
  const wind = tileFbm(uv.mul(3).add(1), 3, 4);
  const root = smoothstep(0.012, 0.05, abs(tileNoise(uv.mul(3).add(wind.mul(0.35)), vec2(3)))).oneMinus();
  let c = varyByCell(vec3(0.085, 0.058, 0.032), leaf.z, 0.5).mul(n.mul(0.4).add(0.9));
  c = mix(c, varyByCell(vec3(0.125, 0.078, 0.034), over.z.mul(3).fract(), 0.5), lies.mul(0.65));
  c = mix(c, vec3(0.046, 0.076, 0.024).mul(n2.mul(0.7).add(1)), moss.mul(0.7));
  c = mix(c, vec3(0.1, 0.072, 0.045).mul(n2.mul(0.6).add(1)), root.mul(0.5));
  const h = n
    .mul(0.12)
    .add(0.4)
    .add(lies.mul(0.14))
    .add(moss.mul(n2.mul(0.2).add(0.12)))
    .add(root.mul(0.35));
  return { alb: c, h, r: float(0.92) };
};

const seabed: Pattern = (uv: V2) => {
  const n = tileFbm(uv.mul(4), 4, 5);
  const fine = tileFbm(uv.mul(34).add(3), 34, 3);
  // ripples the water left: they bend, fork and die out
  const bend = tileFbm(uv.mul(3).add(8), 3, 4).mul(1.5);
  const ripple = abs(fract(uv.y.mul(24).add(bend)).sub(0.5)).mul(2);
  const still = smoothstep(0.02, 0.3, tileFbm(uv.mul(3).add(2), 3, 4));
  const flag = tileVoronoi(uv.mul(5).add(n.mul(0.12)), vec2(5));
  // drowned flagstones look out of the sand here and there
  const bare = smoothstep(0.1, 0.24, tileFbm(uv.mul(3).add(12), 3, 4)).mul(smoothstep(0.03, 0.09, flag.y));
  const shell = tileVoronoi(uv.mul(46).add(5), vec2(46));
  const bits = smoothstep(0.14, 0.24, shell.x).oneMinus().mul(step(0.93, shell.z));
  let c = vec3(0.145, 0.142, 0.118).mul(n.mul(0.4).add(fine.mul(0.25)).add(0.95));
  c = c.mul(mix(ripple.mul(0.3).add(0.8), 1, still));
  c = mix(c, varyByCell(vec3(0.07, 0.098, 0.1), flag.z, 0.3).mul(fine.mul(0.5).add(1)), bare.mul(0.9));
  c = mix(c, vec3(0.26, 0.245, 0.2), bits.mul(0.7));
  const sand = ripple.mul(0.22).mul(still.oneMinus()).add(0.38);
  const h = mix(sand, flag.z.mul(0.1).add(0.62), bare).add(fine.mul(0.06)).add(bits.mul(0.15));
  return { alb: c, h, r: mix(0.62, 0.42, bare) };
};

/** Flags in rows of `rows`, each row shifted by half a stone: gap (0 in the joint), and the stone's own number. */
function flags(uv: V2, cols: number, rows: number, joint: number): { stone: F; id: F } {
  const row = floor(uv.y.mul(rows));
  const x = uv.x.mul(cols).add(mod(row, 2).mul(0.5));
  const [fx, fy] = [fract(x), fract(uv.y.mul(rows))];
  const edge = min(min(fx, fx.oneMinus()).div(cols), min(fy, fy.oneMinus()).div(rows));
  const at = vec2(mod(floor(x), cols), row);
  const id = fract(at.x.mul(0.618).add(at.y.mul(0.379)).add(at.x.mul(at.y).mul(0.237)));
  return { stone: smoothstep(joint * 0.4, joint, edge), id };
}

const marble: Pattern = (uv: V2) => {
  const n = tileFbm(uv.mul(4), 4, 6);
  const fine = tileFbm(uv.mul(40).add(2), 40, 3);
  const { stone, id } = flags(uv.add(vec2(n, fine).mul(0.0022)), 4, 6, 0.0034);
  const vein = sstep(0.05, 0, abs(tileFbm(uv.mul(5).add(id.mul(5).floor()), 5, 5))).mul(0.4);
  const crack = tileVoronoi(uv.mul(7).add(n.mul(0.5)), vec2(7));
  const broken = smoothstep(0.004, 0.022, crack.y).oneMinus().mul(step(0.6, id));
  const grime = smoothstep(-0.05, 0.4, tileFbm(uv.mul(3).add(5), 3, 5));
  let c = varyByCell(vec3(0.195, 0.2, 0.208), id, 0.2).mul(n.mul(0.22).add(fine.mul(0.12)).add(0.96));
  c = mix(c, vec3(0.115, 0.13, 0.15), vein);
  c = mix(c, vec3(0.1, 0.096, 0.08), grime.mul(0.65));
  c = mix(vec3(0.05, 0.052, 0.036), c, stone.mul(broken.mul(0.8).oneMinus()));
  const h = stone.mul(id.mul(0.3).add(0.42)).add(fine.mul(0.05)).sub(broken.mul(0.25));
  return { alb: c, h, r: mix(0.85, mix(0.45, 0.75, grime), stone) };
};

const astral: Pattern = (uv: V2) => {
  const n = tileFbm(uv.mul(4).add(3), 4, 6);
  const fine = tileFbm(uv.mul(40).add(6), 40, 3);
  // large squares laid on the corner, a small square between every four of them
  const cell = fract(uv.mul(6).add(vec2(n, fine).mul(0.01))).sub(0.5);
  const no = mod(floor(uv.mul(6)), 6);
  const id = fract(no.x.mul(0.618).add(no.y.mul(0.473)).add(no.x.mul(no.y).mul(0.317)));
  const a = abs(cell);
  const lozenge = float(0.31).sub(float(1).sub(a.x).sub(a.y));
  const side = float(0.5).sub(max(a.x, a.y));
  const inner = smoothstep(0, 0.012, lozenge);
  const joint = max(smoothstep(0.005, 0.014, side), inner).mul(smoothstep(0.004, 0.013, abs(lozenge)));
  // a thin line of light set in some of the stones: a ring round a four-pointed star
  const d = cell.length();
  const point = a.x.mul(a.y).mul(26).add(d);
  const star = smoothstep(0.17, 0.185, point).oneMinus();
  const ring = smoothstep(0.004, 0.009, abs(d.sub(0.27))).oneMinus();
  const drawn = max(star.mul(0.8), ring)
    .mul(step(0.8, id))
    .mul(smoothstep(-0.3, 0.1, fine.add(n)));
  const worn = smoothstep(0, 0.4, tileFbm(uv.mul(3).add(9), 3, 5));
  let c = varyByCell(vec3(0.06, 0.06, 0.082), id, 0.4).mul(n.mul(0.4).add(fine.mul(0.25)).add(1));
  c = mix(c, vec3(0.098, 0.092, 0.108).mul(fine.mul(0.4).add(1)), inner);
  c = mix(c, vec3(0.092, 0.086, 0.088), worn.mul(0.65));
  c = mix(vec3(0.03, 0.028, 0.034), c, joint);
  c = mix(c, vec3(0.3, 0.2, 0.86), drawn);
  const h = joint.mul(id.mul(0.3).add(0.3)).add(0.12).add(fine.mul(0.05)).sub(drawn.mul(0.06));
  return { alb: c, h, r: mix(0.85, mix(0.42, 0.75, worn), joint) };
};

export const SOIL_PATTERNS = { cinder, mould, seabed, marble, astral } as const;
