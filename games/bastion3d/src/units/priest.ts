// Stagger heal scans by slot. A tie goes to the lower slot for deterministic replay.
import { MINISTRY as M } from '../data/priest.ts';
import { E, EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { mend } from './ailments.ts';
import { SQ, solGather, solHits } from './soldier-grid.ts';
import { SOL, type Soldier } from './units.ts';
export function priestHeal(p: Soldier): void {
  if (p.hush > 0 || !p.autoHeal || G.time + 1e-6 < p.healReady || (G.step + p.slot) % M.thinkTicks !== 0) return;
  SQ[0] = p.x;
  SQ[1] = p.z;
  SQ[2] = M.radius;
  const n = solGather();
  const hits = solHits();
  let best: Soldier | undefined;
  let ratio = 1;
  for (let k = 0; k < n; k++) {
    const s = SOL[hits[k]];
    if (!s.alive || s.f !== p.f || s.hp >= s.def.hp || (s.x - p.x) ** 2 + (s.z - p.z) ** 2 > M.radius ** 2) continue;
    const r = s.hp / s.def.hp;
    if (r < ratio || (best && r === ratio && s.slot < best.slot)) {
      best = s;
      ratio = r;
    }
  }
  if (!best) return;
  const heal = mend(best, M.amount * (best.def.hero ? M.heroFactor : 1));
  p.healReady = G.time + M.interval;
  EV.emit(E.heroHeal, best.x, 0, best.z, heal, p.slot + 1);
}
