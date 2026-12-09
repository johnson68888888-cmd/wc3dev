// Smoke inhalation: on each smoke tick every alive soldier standing on a cloud cell (gSmoke) takes
// SMOKE_CHOKE.dps × SMOKE_SIM.tick. The hero (def.hero) never coughs; zombies are unaffected. Stateless.
import { crossed } from '@wc3dev/core';
import { SMOKE_SIM } from './data/smoke.ts';
import { SMOKE_CHOKE } from './data/smoke-choke.ts';
import { G } from './game-state.ts';
import { cellIdx } from './grid.ts';
import { gSmoke } from './smoke.ts';
import { SOL, type Soldier, uDamage } from './units.ts';

const HIT = SMOKE_CHOKE.dps * SMOKE_SIM.tick;

/** Whether soldier s coughs: alive, not the hero, on a smoke cell. */
export function choking(s: Soldier): boolean {
  if (!s.alive || s.def.hero) return false;
  const c = cellIdx(s.x, s.z);
  return c >= 0 && gSmoke[c] === 1;
}

/** Per step (after smokeStep): on a smoke tick, hurts every alive soldier on a smoke cell. */
export function smokeChokeStep(dt: number): void {
  if (!crossed(G.time, dt, SMOKE_SIM.tick)) return;
  for (let k = 0; k < SOL.length; k++) {
    const s = SOL[k];
    if (choking(s)) uDamage(s, HIT, SMOKE_CHOKE.atk);
  }
}
