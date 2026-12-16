// A suspended, openwork clock. Its hands actually run backwards and meet at midnight when the verse locks.
import { TAU } from '@wc3dev/core';
import { type FxIn, sstep } from '@wc3dev/render';
import { abs, cos, exp, fract, max, mix, positionGeometry, sin, smoothstep, step, vec3, vec4 } from 'three/tsl';
import type { Node } from 'three/webgpu';
import { glowLine, turnOf } from '../heroes/spell-ink.ts';

type F = Node<'float'>;
type V = Node<'vec2'>;
function pointer(p: V, angle: F, len: number): F {
  const x = abs(p.x.mul(cos(angle)).add(p.y.mul(sin(angle))));
  const y = p.x.mul(sin(angle)).sub(p.y.mul(cos(angle)));
  const side = abs(y.sub(len * 0.79)).mul(0.35);
  const lance = glowLine(x.add(side).sub(0.042), 0.005);
  const spine = glowLine(x, 0.007).add(glowLine(x, 0.021).mul(0.24));
  return spine
    .add(lance)
    .mul(smoothstep(-0.17, -0.06, y))
    .mul(sstep(len, len - 0.035, y));
}
function movement(r: F, a: F, theta: F): F {
  const gear = step(0.34, sin(a.mul(TAU * 48).sub(theta.mul(2))));
  const outer = r.sub(gear.mul(0.025)).sub(0.739);
  const sweep = sin(a.mul(TAU * 6).add(theta));
  const cut = sin(a.mul(TAU * 6).sub(theta));
  const ornament = sweep.mul(cut).mul(0.17).add(0.45);
  const ribs = glowLine(r.sub(ornament), 0.006).add(glowLine(r.sub(ornament.mul(0.69)), 0.004));
  const frame = glowLine(outer, 0.007)
    .add(glowLine(r.sub(0.69), 0.004))
    .add(glowLine(r.sub(0.58), 0.006));
  return frame.add(ribs.mul(0.48)).add(glowLine(r.sub(0.118), 0.007));
}
function marks(r: F, a: F): F {
  const sector = abs(fract(a.mul(12).add(0.5)).sub(0.5));
  const pin = abs(fract(a.mul(60).add(0.5)).sub(0.5));
  const ticks = sstep(0.12, 0.018, pin)
    .mul(smoothstep(0.62, 0.64, r))
    .mul(sstep(0.687, 0.671, r));
  const diamond = sector
    .mul(0.82)
    .add(abs(r.sub(0.805)).mul(0.7))
    .sub(0.093);
  const index = glowLine(diamond, 0.009).add(sstep(0.03, 0.002, sector).mul(sstep(0.191, 0.05, abs(r.sub(0.79)))));
  const arch = abs(r.sub(0.76)).add(sector.oneMinus().mul(0.36)).sub(0.29);
  return index.add(ticks.mul(0.88)).add(glowLine(arch, 0.005).mul(0.53));
}
export function dial({ t, seed }: FxIn): Node<'vec4'> {
  const p = positionGeometry.xz;
  const r = p.length();
  const a = turnOf(p);
  const theta = abs(seed);
  const halo = step(seed, 0);
  const iris = glowLine(r.sub(0.196), 0.012).add(glowLine(r.sub(0.7), 0.047));
  const hands = pointer(p, theta, 0.702).add(pointer(p, theta.mul(-0.34), 0.47));
  const brass = marks(r, a).add(movement(r, a, theta).mul(0.73));
  const red = vec3(1.67, 0.027, 0.044);
  const gold = vec3(1.94, 1.13, 0.32);
  const filigree = mix(red, gold, halo.mul(0.45).add(0.49)).mul(brass);
  const shine = max(hands, glowLine(r.sub(0.064), 0.021)).mul(vec3(2.87, 2.36, 1.12));
  const haze = iris.mul(0.38).add(exp(r.mul(-4.8)).mul(0.28));
  const edge = sstep(0.985, 0.923, r);
  const dark = sstep(0.8, 0.685, r).mul(halo.mul(-0.44).add(0.83)).add(brass.mul(0.37));
  // Keep the worn crown open at the centre. The cast dial still shows both hands and its dark core.
  const alpha = t.mul(edge).mul(halo.mul(smoothstep(0.32, 0.61, r).sub(1)).add(1));
  return vec4(filigree.add(shine).add(red.mul(haze)).mul(alpha), dark.saturate().mul(alpha));
}
