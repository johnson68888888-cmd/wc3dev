// Player ownership inside the human faction. Only actual takeovers need a timer in G.
import type { Building } from '../buildings/buildings.ts';
import { IDLE_SECONDS } from '../data/ai.ts';
import type { FactionId } from '../data/factions.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { soldierIdle } from '../units/idle.ts';
import type { Soldier } from '../units/units.ts';
import type { Deputy } from './faction-state.ts';
import { ISSUE } from './touch.ts';

export const playerDeputy = (): Deputy => G.factions[HUMAN].deputy as Deputy;

export function inControlScope(f: FactionId, building: boolean): boolean {
  const d = playerDeputy();
  return f === HUMAN && d.on && (building || d.scope === 'all');
}

export function returnSeconds(kind: keyof typeof IDLE_SECONDS): number {
  const delay = playerDeputy().delay;
  return delay === 'default' ? IDLE_SECONDS[kind] : delay === 'never' ? Number.POSITIVE_INFINITY : delay;
}

/** Sample at command time too, so a job finished on the very next step still gets the full delay. */
export function controlBusy(o: Building | Soldier): boolean {
  if ('slot' in o) return !soldierIdle(o) || o.enter >= 0 || (!!o.def.hero && !!G.hero.pickId);
  // Upgrades finish synchronously in upgradeApply.
  return !o.done || o.rep > 0 || o.queue.length > 0;
}

/** A second order restarts the clock. Repair-all borrows only buildings previously managed by the AI. */
export function takeControl(o: Building | Soldier, repairOnly = false): void {
  const slot = 'slot' in o ? o.slot : -1;
  if (ISSUE.ai || !o.alive || !inControlScope(o.f, slot < 0)) return;
  const held = playerDeputy().held;
  const since = controlBusy(o) ? -1 : G.step;
  if (o.ai) {
    o.ai = false;
    held.push({ id: o.id, slot, since, repairOnly });
  } else if (!repairOnly) {
    for (const row of held) {
      if (row.slot !== slot || row.id !== o.id) continue;
      row.since = since;
      row.repairOnly = false;
      break;
    }
  }
}
