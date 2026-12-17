// Optional loot and forge pulses use the same inventory and upgrade rules as the player's commands.
import { UPGRADE } from '../data/forge.ts';
import { BAG0 } from '../data/hero.ts';
import { heroUnit } from '../heroes/hero.ts';
import { G } from '../sim/game-state.ts';
import { gearAt, upApply, upCheck } from './forge.ts';
import { sweepNearby } from './pickup.ts';
import { slotLevel } from './upgrade.ts';

function upgradeNext(): void {
  const { cap, reserve, priority } = G.loot.options;
  let slot = -1;
  let best = Number.POSITIVE_INFINITY;
  for (let i = 0; i < BAG0; i++) {
    const g = gearAt(i);
    if (!g || g.shop) continue;
    const level = slotLevel(g);
    if (level >= Math.min(cap, UPGRADE.caps[g.q]) || G.mats.scrap - UPGRADE.cost[level].scrap < reserve || upCheck(i))
      continue;
    const preferred = priority === 0 ? i === 0 : priority === 1 && i >= 1 && i <= 4;
    const score = level - (preferred ? UPGRADE.max : 0);
    if (score < best) {
      best = score;
      slot = i;
    }
  }
  if (slot >= 0) upApply(slot);
}
export function gearAutoStep(): void {
  const { radius, cap } = G.loot.options;
  if (!(radius || cap) || G.over) return;
  const s = heroUnit();
  if (!s) return;
  if (radius && !G.hero.pickId) sweepNearby(s.x, s.z, radius);
  if (cap) upgradeNext();
}
