// TSL noise: fbm on MaterialX gradient noise, 2D hashes and a voronoi edge distance (real shader functions).
import {
  dot,
  Fn,
  float,
  floor,
  fract,
  If,
  ivec3,
  Loop,
  min,
  mix,
  normalize,
  select,
  sin,
  uint,
  uvec3,
  vec2,
  vec3,
} from 'three/tsl';
import type { Node } from 'three/webgpu';

/** MaterialX's constant for a hash of three integers. */
const SEED = 0xdeadbeef + 25;
/** Its final mix (Bob Jenkins' lookup3): [changed, by, bits turned left]. */
const MIX = [
  [2, 1, 14],
  [0, 2, 11],
  [1, 0, 25],
  [2, 1, 16],
  [0, 2, 4],
  [1, 0, 14],
  [2, 1, 24],
] as const;

const product = (v: Node<'vec3'>): Node<'float'> => v.x.mul(v.y).mul(v.z);
/** One of the 16 gradients, picked by the hash, times the way `d` from its corner. Without `uniformFlow` TSL writes a
 *  `select` as branches: a fifth more GPU time. */
function slope(hash: Node<'uint'>, d: Node<'vec3'>): Node<'float'> {
  const h = hash.bitAnd(uint(15)).toVar();
  const u = select(h.lessThan(uint(8)), d.x, d.y)
    .uniformFlow()
    .toVar();
  const side = select(h.equal(uint(12)).or(h.equal(uint(14))), d.x, d.z).uniformFlow();
  const v = select(h.lessThan(uint(4)), d.y, side)
    .uniformFlow()
    .toVar();
  const flip = (bit: number, x: Node<'float'>) =>
    select(h.bitAnd(uint(bit)).equal(uint(0)), x, x.negate()).uniformFlow();
  return flip(1, u).add(flip(2, v));
}

/** The same values as MaterialX's `mx_noise_float`, with the eight corners in a loop: that one writes its hash out
 *  eight times a call and the compiler copies every call, most of the time a shader with noise takes to compile. */
const noiseFn = Fn(([p]: [Node<'vec3'>]) => {
  const cell = floor(p).toVar();
  const f = p.sub(cell).toVar();
  const w = f
    .mul(f)
    .mul(f)
    .mul(f.mul(f.mul(6).sub(15)).add(10))
    .toVar();
  const sum = float(0).toVar();
  Loop(8, ({ i }: { i: Node<'int'> }) => {
    const at = ivec3(i.bitAnd(1), i.shiftRight(1).bitAnd(1), i.shiftRight(2)).toVar();
    const side = vec3(at).toVar();
    const start = uvec3(ivec3(cell).add(at)).add(uint(SEED));
    const h = [start.x.toVar(), start.y.toVar(), start.z.toVar()] as const;
    for (const [to, by, bits] of MIX) {
      h[to].bitXorAssign(h[by]);
      h[to].subAssign(h[by].shiftLeft(uint(bits)).bitOr(h[by].shiftRight(uint(32 - bits))));
    }
    sum.addAssign(slope(h[2], f.sub(side).toVar()).mul(product(mix(vec3(1).sub(w), w, side))));
  });
  return sum.mul(0.982);
}).setLayout({ name: 'noise3', type: 'float', inputs: [{ name: 'p', type: 'vec3' }] });

/** Gradient noise in about [-1, 1]. */
export function snoise(p: Node<'vec3'>): Node<'float'> {
  return noiseFn(p);
}

const fbmFn = Fn(([p0]: [Node<'vec3'>]) => {
  const p = p0.toVar();
  const s = float(0).toVar();
  const a = float(0.5).toVar();
  Loop(4, () => {
    s.addAssign(snoise(p).mul(a));
    p.assign(p.mul(2.02).add(vec3(1.7, 9.2, 3.1)));
    a.mulAssign(0.5);
  });
  return s;
}).setLayout({ name: 'fbm4', type: 'float', inputs: [{ name: 'p', type: 'vec3' }] });

/** Four octaves of snoise, about [-1, 1]. */
export function fbm(p: Node<'vec3'>): Node<'float'> {
  return fbmFn(p);
}

/** Two hashes in [0, 1) of a 2D point. */
export function hash22(p: Node<'vec2'>): Node<'vec2'> {
  const q = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
  return fract(sin(q).mul(43758.5453));
}

const voronoiEdgeFn = Fn(([x]: [Node<'vec2'>]) => {
  const n = x.floor();
  const f = x.fract();
  const mg = vec2(0).toVar();
  const mr = vec2(0).toVar();
  const md = float(8).toVar();
  const R1 = { start: -1, end: 1, condition: '<=' } as const;
  Loop(R1, R1, ({ i, j }: { i: Node<'int'>; j: Node<'int'> }) => {
    const g = vec2(float(i), float(j));
    const r = g.add(hash22(n.add(g))).sub(f);
    const d = dot(r, r);
    If(d.lessThan(md), () => {
      md.assign(d);
      mr.assign(r);
      mg.assign(g);
    });
  });
  md.assign(8);
  const R2 = { start: -2, end: 2, condition: '<=' } as const;
  Loop(R2, R2, ({ i, j }: { i: Node<'int'>; j: Node<'int'> }) => {
    const g = mg.add(vec2(float(i), float(j)));
    const r = g.add(hash22(n.add(g))).sub(f);
    const e = mr.sub(r);
    If(dot(e, e).greaterThan(0.00001), () => {
      md.assign(min(md, dot(mr.add(r).mul(0.5), normalize(r.sub(mr)))));
    });
  });
  return md;
}).setLayout({ name: 'voronoiEdge', type: 'float', inputs: [{ name: 'x', type: 'vec2' }] });

/** Distance to the nearest voronoi cell border (cracks, cobbles). */
export function voronoiEdge(x: Node<'vec2'>): Node<'float'> {
  return voronoiEdgeFn(x);
}
