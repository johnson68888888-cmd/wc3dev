// Tileable TSL noise for baked textures: hash, periodic gradient noise / fbm, periodic voronoi, per-cell colour.
import { dot, Fn, float, fract, If, Loop, mix, mod, sqrt, vec2, vec3 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { hash22 } from './noise.ts';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** Hash in [0, 1) of a 2D point. */
export const tileHash = Fn(([p0]: [V2]) => {
  const p = fract(p0.mul(vec2(123.34, 456.21))).toVar();
  p.addAssign(dot(p, p.add(45.32)));
  return fract(p.x.mul(p.y));
}).setLayout({ name: 'tileHash', type: 'float', inputs: [{ name: 'p', type: 'vec2' }] });

const corner = (i: V2, f: V2, per: V2, ox: number, oy: number): F => {
  const o = vec2(ox, oy);
  return dot(
    hash22(mod(i.add(o), per))
      .mul(2)
      .sub(1),
    f.sub(o),
  );
};

/** Periodic gradient noise (period in lattice cells), about [-1, 1]. */
export const tileNoise = Fn(([p, per]: [V2, V2]) => {
  const i = p.floor();
  const f = p.fract();
  const u = f.mul(f).mul(f.mul(-2).add(3));
  const a = corner(i, f, per, 0, 0);
  const b = corner(i, f, per, 1, 0);
  const c = corner(i, f, per, 0, 1);
  const d = corner(i, f, per, 1, 1);
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y).mul(1.5);
}).setLayout({
  name: 'tileNoise',
  type: 'float',
  inputs: [
    { name: 'p', type: 'vec2' },
    { name: 'per', type: 'vec2' },
  ],
});

/** Periodic fbm with `oct` octaves (unrolled; oct is a build-time constant). */
export function tileFbm(p: V2, per: V2 | number, oct: number): F {
  let s: F = float(0);
  let a = 0.5;
  let pp = p;
  let pr: V2 = typeof per === 'number' ? vec2(per) : per;
  for (let i = 0; i < oct; i++) {
    s = s.add(tileNoise(pp, pr).mul(a));
    pp = pp.mul(2);
    pr = pr.mul(2);
    a *= 0.5;
  }
  return s;
}

/** Periodic voronoi: x = F1, y = F2 - F1 (edge distance), z = cell hash. */
export const tileVoronoi = Fn(([p, per]: [V2, V2]) => {
  const i = p.floor();
  const f = p.fract();
  const d1 = float(8).toVar();
  const d2 = float(8).toVar();
  const id = float(0).toVar();
  const R1 = { start: -1, end: 1, condition: '<=' } as const;
  Loop(R1, R1, ({ i: x, j: y }: { i: Node<'int'>; j: Node<'int'> }) => {
    const o = vec2(float(x), float(y));
    const c = mod(i.add(o), per);
    const r = o.add(hash22(c).mul(0.8)).add(0.1).sub(f);
    const d = dot(r, r);
    If(d.lessThan(d1), () => {
      d2.assign(d1);
      d1.assign(d);
      id.assign(tileHash(c.add(0.37)));
    }).ElseIf(d.lessThan(d2), () => {
      d2.assign(d);
    });
  });
  return vec3(sqrt(d1), sqrt(d2).sub(sqrt(d1)), id);
}).setLayout({
  name: 'tileVoronoi',
  type: 'vec3',
  inputs: [
    { name: 'p', type: 'vec2' },
    { name: 'per', type: 'vec2' },
  ],
});

/** Colour varied per cell id by ±amt. */
export function varyByCell(c: V3, id: F, amt: number): V3 {
  return c.mul(
    id
      .sub(0.5)
      .mul(2 * amt)
      .add(1),
  );
}
