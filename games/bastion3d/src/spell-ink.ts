// Strokes the spell shaders draw with (TSL): glowing lines, runes and rings of them, star polygons.
import { TAU } from '@wc3dev/core';
import { sstep, uRgb } from '@wc3dev/render';
import { abs, atan, clamp, cos, dot, exp, float, floor, fract, min, mix, sin, step, vec2 } from 'three/tsl';
import type * as THREE from 'three/webgpu';

type F = THREE.Node<'float'>;
type V2 = THREE.Node<'vec2'>;
type Rgb = readonly [number, number, number];

/** Light of a spell by its heat k (0..1): deep -> lit over the first half, then towards hot. */
export const heatRamp = (L: { deep: Rgb; lit: Rgb; hot: Rgb }, k: F): THREE.Node<'vec3'> =>
  mix(mix(uRgb(L.deep), uRgb(L.lit), k.mul(2).saturate()), uRgb(L.hot), k.sub(0.5).saturate());

export const hash = (id: F, k: number): F => fract(sin(id.mul(12.9898).add(k * 7.31)).mul(43758.5453));
/** A glowing line where `d` is 0, `w` wide. */
export const glowLine = (d: F, w: number): F => exp(abs(d).div(-w));
/** Angle of a point in the XZ plane, 0..1 of a turn. */
export const turnOf = (p: V2): F => atan(p.y, p.x).div(TAU).add(0.5);
function segment(p: V2, a: V2, b: V2): F {
  const pa = p.sub(a);
  const ba = b.sub(a);
  return pa.sub(ba.mul(clamp(dot(pa, ba).div(dot(ba, ba)), 0, 1))).length();
}

/** Ink of rune `id` at q (y in -1..1): a stem and up to three strokes off it, some mirrored. */
function rune(q: V2, id: F): F {
  const p = vec2(q.x.mul(step(0.5, hash(id, 1)).mul(2).sub(1)), q.y);
  const hi = hash(id, 2).mul(0.6).add(0.2);
  const lo = hash(id, 3).mul(0.6).sub(0.7);
  const stem = segment(p, vec2(-0.25, -0.85), vec2(-0.25, 0.85));
  const a = segment(p, vec2(-0.25, hi), vec2(0.3, hi.sub(0.4)));
  const b = segment(p, vec2(-0.25, lo), vec2(0.3, lo.add(hash(id, 4).sub(0.35))));
  const c = segment(p, vec2(0.3, -0.85), vec2(0.3, 0.2)).add(step(hash(id, 5), 0.55).mul(9));
  const d = min(min(stem, a), min(b, c));
  return sstep(0.17, 0.07, d).add(exp(d.mul(-6)).mul(0.28));
}

/** A ring of `n` runes: `turn` round it, `y` -1..1 across it, each cell `w` half-heights wide. */
export function runeRing(turn: F, y: F, n: number, w: number): F {
  const u = fract(turn).mul(n);
  return rune(vec2(fract(u).sub(0.5).mul(w), y), floor(u)).mul(sstep(1.2, 1, abs(y)));
}

/** Distance to the lines of the star polygon {n / k} of radius `R`, at radius r and `turn`. */
export function star(r: F, turn: F, R: number, n: number, k: number): F {
  const a = fract(turn.mul(n))
    .sub(0.5)
    .mul(TAU / n);
  const off = R * Math.cos((Math.PI * k) / n);
  let d: F = float(9);
  for (let j = -2; j <= 2; j++) d = min(d, abs(r.mul(cos(a.add((j * TAU) / n))).sub(off)));
  return d;
}
