// Smoke cloud view: each sim cloud sheds the existing smoke puffs (particles.ts) over its disc, rate by its area.
import { SMOKE_VIEW } from './data/smoke.ts';
import { fxSmoke, R } from './particles.ts';
import { SMK } from './smoke.ts';

/** Per frame: puffs from every live cloud (a fractional count is rolled each frame, so no state is kept). */
export function smokeView(dt: number): void {
  for (let i = 0; i < SMK.n; i++) {
    const r = SMK.r[i];
    const want = SMOKE_VIEW.rate * dt * r * r;
    const n = Math.floor(want) + +(R() < want - Math.floor(want));
    if (n > 0) fxSmoke(SMK.x[i], SMK.z[i], n, r * 2, SMOKE_VIEW.y);
  }
}
