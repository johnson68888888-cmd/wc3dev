// Player ownership inside the human faction. Only actual takeovers need a timer in G.
import type { Building } from '../buildings/buildings.ts';
import { researchAt } from '../buildings/research-state.ts';
import { IDLE_SECONDS } from '../data/ai.ts';
import type { FactionId } from '../data/factions.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { soldierIdle } from '../units/idle.ts';
import type { Soldier } from '../units/units.ts';
import type { Deputy, HeroPilot } from './faction-state.ts';
import { ISSUE } from './touch.ts';

export const playerDeputy = (): Deputy => G.factions[HUMAN].deputy as Deputy;

export const heroPilot = (): HeroPilot => G.factions[HUMAN].pilot as HeroPilot;
export const delegatedRun = (): boolean => playerDeputy().fullSteps * 2 > G.step;
export const controlOn = (): boolean => playerDeputy().on || heroPilot().on;

export function inControlScope(f: FactionId, def: Building['def'] | Soldier['def']): boolean {
  if (f !== HUMAN) return false;
  const d = playerDeputy();
  // Summoning is a train command. Only the altar joins the hero when city control is off.
  if ('w' in def) return d.on || (def.key === 'altar' && heroPilot().on);
  return (d.on && d.scope === 'all') || (!!def.hero && heroPilot().on);
}

export function returnSeconds(kind: keyof typeof IDLE_SECONDS): number {
  const delay = playerDeputy().delay;
  return delay === 'default' ? IDLE_SECONDS[kind] : delay === 'never' ? Number.POSITIVE_INFINITY : delay;
}

/** Sample at command time too, so a job finished on the very next step still gets the full delay. */
export function controlBusy(o: Building | Soldier): boolean {
  if ('slot' in o) return !soldierIdle(o) || o.enter >= 0 || (!!o.def.hero && !!G.hero.pickId);
  // Upgrades finish synchronously in upgradeApply.
  return !o.done || o.rep > 0 || o.queue.length > 0 || !!researchAt(o.id);
}

/** A second order restarts the clock. Repair-all borrows only buildings previously managed by the AI. */
export function takeControl(o: Building | Soldier, repairOnly = false): void {
  const slot = 'slot' in o ? o.slot : -1;
  if (ISSUE.ai || !o.alive || !inControlScope(o.f, o.def)) return;
  const held = playerDeputy().held;
  const since = controlBusy(o) ? -1 : G.step;
  if (o.ai) {
    o.ai = false;
    const army = playerDeputy().army;
    if (army && slot >= 0 && slot < army.ids.length) army.ids[slot] = -1;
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
