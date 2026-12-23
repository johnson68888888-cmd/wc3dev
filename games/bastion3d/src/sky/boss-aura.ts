// The light that lives on the emperor's body in either form, and which of his bodies wears it.
import { groundY } from '../world/heights.ts';
import { SECOND_AURAS } from './ascended-aura.ts';
import { CORE_AT, on, TIPS } from './aura-kit.ts';
import type { Emperor } from './emperor.ts';
import { FIRST_AURAS } from './emperor-aura.ts';
import type { Body } from './fighter-view.ts';
import type { Tempest } from './storm.ts';
import { BLUE, type Place3, part } from './tones.ts';
import { crawl, PALE, voltArc } from './volt.ts';

/** His passive, always to be seen: blows stored round the heart, or the overload that crawls over him. */
function heart(s: Tempest, f: Emperor, b: Body): void {
  const p = on(b, CORE_AT[f.form]);
  s.glow(...p, 1.9, BLUE, 0.5 + 0.14 * Math.sin(s.time * 2.1));
  if (f.form === 'J2') {
    for (let k = 0; k < f.charge; k++) {
      const turn = s.time * 3.2 + k * 2.1;
      const q: Place3 = [p[0] + Math.cos(turn) * 1.7, p[1] + 0.5 * Math.sin(turn * 1.7), p[2] + Math.sin(turn) * 1.7];
      s.glow(...q, 1.1, BLUE, 1.5);
      voltArc(p, q, s.time, k * 7, 0.35, 0.7, PALE);
    }
    return;
  }
  for (const a of TIPS.J3) s.glow(...on(b, a), 0.9 + f.charge, BLUE, 0.3 + 0.5 * f.charge);
  if (f.charge > 0.2) {
    crawl(...p, 1.7, s.time, 41, Math.round(12 * f.charge), f.charge, PALE);
    const hip = part(p, [f.x, groundY(f.x, f.z) + 2, f.z], 0.6);
    crawl(...hip, 1.5, s.time, 57, Math.round(8 * f.charge), f.charge);
  }
}
export function emperorAura(s: Tempest, f: Emperor, b: Body): void {
  if (f.clip !== 'Sleep') heart(s, f, b);
  (f.form === 'J2' ? FIRST_AURAS : SECOND_AURAS)[f.clip]?.(s, f, b);
}
