// Sun direction over the day: elevation rises from SUN.low to SUN.high and back, azimuth sweeps SUN.sweep. Pure.
import { lerp } from '@wc3dev/core';
import { SUN } from '../data/sun-arc.ts';

/** Unit vector towards the sun at day progress t01 (0 dawn .. 1 dusk, clamped), written into `out`. */
export function sunDir(t01: number, out: [number, number, number] = [0, 0, 0]): [number, number, number] {
  const t = Math.min(1, Math.max(0, t01));
  const e = lerp(SUN.low, SUN.high, Math.sin(Math.PI * t));
  const a = SUN.az + (t - 0.5) * SUN.sweep;
  const c = Math.cos(e);
  out[0] = c * Math.cos(a);
  out[1] = Math.sin(e);
  out[2] = c * Math.sin(a);
  return out;
}
