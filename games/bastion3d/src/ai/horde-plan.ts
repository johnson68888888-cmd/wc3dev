// Runs the horde's plan (data/horde-plan.ts): the phase reached and what it allows.

import { finalBossDown } from '../boss/hell.ts';
import { RAISE } from '../data/horde-buildings.ts';
import type { HordeAct, HordeCheck, HordePhase } from '../data/horde-plan.ts';
import { MUTATION_KEYS } from '../data/mutations.ts';
import { choosePlan, enemyPlans } from '../data/plan-book.ts';
import { G } from '../sim/game-state.ts';
import { playerDeputy } from './control-state.ts';
import type { Horde } from './faction-state.ts';
import { horde } from './horde-state.ts';

const campaign = () => choosePlan(enemyPlans, playerDeputy().style, G.diff);
const CHECKS: Record<HordeCheck, (h: Horde) => boolean> = {
  poolWave: () => G.wave >= RAISE.poolWave,
  bred: (h) => h.mutations.length + h.research.length >= MUTATION_KEYS.length,
  final: () => G.wave >= G.rules.waves,
  kingDown: finalBossDown,
};

/** The last phase whose checks all hold. */
export function hordePhase(h: Horde): number {
  const phases = campaign();
  let k = 0;
  for (let i = 1; i < phases.length; i++) if (phases[i].from.every((c) => CHECKS[c](h))) k = i;
  return k;
}

/** A phase once reached holds (the horde never goes back to an earlier plan). */
export function sensePlan(h: Horde): void {
  h.stage = Math.max(h.stage, hordePhase(h));
}

/** The phase the horde is in (the first one when it has no plan). */
export const planRow = (): HordePhase => campaign()[horde()?.stage ?? 0];
/** Whether the current phase lets the horde do `a`. */
export const hordeMay = (a: HordeAct): boolean => planRow().acts.includes(a);
