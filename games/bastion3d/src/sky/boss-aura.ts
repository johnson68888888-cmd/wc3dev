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
  s.glow(...p, 1.5, BLUE, 0.5 + 0.14 * Math.sin(s.time * 2.1));
  if (f.form === 'J2') {
    for (let k = 0; k < f.charge; k++) {
      const turn = s.time * 3.2 + k * 2.1;
      const q: Place3 = [p[0] + Math.cos(turn) * 1.3, p[1] + 0.5 * Math.sin(turn * 1.7), p[2] + Math.sin(turn) * 1.3];
      s.glow(...q, 1.1, BLUE, 1.5);
      voltArc(p, q, s.time, k * 7, 0.35, 0.7, PALE);
    }
    return;
  }
  const lit = f.full ? 4 : f.charge;
  for (const [k, a] of TIPS.J3.entries()) {
    const q = on(b, a);
    s.glow(...q, k < lit ? 1.5 : 0.9, BLUE, k < lit ? 1.3 + 0.2 * Math.sin(s.time * 6 + k) : 0.3);
    if (k < lit) voltArc(part(q, p, 0.55), q, s.time, k * 13, 0.4, 0.7, PALE);
  }
  if (lit >= 4) {
    crawl(...p, 1.3, s.time, 41, 12, 1, PALE);
    const hip = part(p, [f.x, groundY(f.x, f.z) + 1.5, f.z], 0.6);
    crawl(...hip, 1.1, s.time, 57, 8, 1);
  }
}
export function emperorAura(s: Tempest, f: Emperor, b: Body): void {
  if (f.clip !== 'Sleep') heart(s, f, b);
  (f.form === 'J2' ? FIRST_AURAS : SECOND_AURAS)[f.clip]?.(s, f, b);
}
