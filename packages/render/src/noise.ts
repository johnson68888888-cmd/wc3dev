// TSL noise: fbm on MaterialX gradient noise, 2D hashes and a voronoi edge distance (real shader functions).
import { dot, Fn, float, fract, If, Loop, min, mx_noise_float, normalize, sin, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';

/** Gradient noise in about [-1, 1]. */
export function snoise(p: Node<'vec3'>): Node<'float'> {
  return mx_noise_float(p);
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
