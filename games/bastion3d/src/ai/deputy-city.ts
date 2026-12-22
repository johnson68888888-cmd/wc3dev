// L2 construction orders and L3/L4 development (the plan in data/city-plan.ts). A refusal falls through to the next
// legal candidate.

import { reqMissing } from '../buildings/tech.ts';
import { CITY, DEPUTY } from '../data/ai.ts';
import { ARMY, PHASE } from '../data/army.ts';
import { BDEF } from '../data/buildings.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { dropPlan } from './blueprint.ts';
import type { BrainAction } from './brain.ts';
import { cityPhase, runPlan } from './city-plan.ts';
import { build, city, countBuildings, counts } from './city-verbs.ts';
import { saveForPost } from './contracts.ts';
import { playerDeputy } from './control-state.ts';
import { recruit, rich } from './deputy-recruit.ts';
import { fixedSite } from './deputy-sites.ts';
import { issue } from './issue.ts';
import { OWN, ownAffords } from './own-view.ts';
import { addCandidate } from './utility.ts';

export { city };

function waveMode(): void {
  const d = playerDeputy();
  city.wave = d.level === 3 && (G.dawnAt > 0 || G.finalSpawned);
  city.prepare = d.level === 3 && G.nextWave - G.time <= CITY.prepare;
  if (d.army) {
    city.wave = d.army.phase === PHASE.defend || G.dawnAt > 0 || G.finalSpawned;
    city.prepare = d.army.phase === PHASE.recall;
  }
}
export function senseCity(): void {
  const d = playerDeputy();
  waveMode();
  city.saving = false;
  city.recover = false;
  if (d.level === 1) return;
  if (d.level === 2 && OWN.trains && OWN.popFree < DEPUTY.popSlack) d.cursor++;
  if (d.level >= 3) {
    countBuildings(!!d.army);
    city.recover =
      !!d.army && (!city.established || !counts.saw || !counts.barracks || G.income[HUMAN].wood < ARMY.wood);
    // A phase once reached holds: earlier goals lost in a wave are rebuilt from the plan, not a reason to regress.
    d.stage = Math.max(d.stage, cityPhase());
  }
  const p = d.plans[0];
  if (!p || d.reviewing || city.wave) return;
  const def = BDEF[p.key];
  // Accumulate a shortfall without starving construction of missing prerequisites.
  if (d.army && !counts.saw && OWN.wood < def.wood) return;
  city.saving = !ownAffords(def.gold, def.wood) && !reqMissing(HUMAN, def);
}

const EMPTY = [] as const;
const none = () => EMPTY;
export const planAction: BrainAction = {
  base: () => CITY.priority.plan,
  cons: none,
  gather(c, act) {
    const d = playerDeputy();
    if (d.level > 1 && !city.wave && !d.reviewing && (!city.saving || d.army) && d.plans.length)
      addCandidate(c, act, 0);
  },
  run() {
    const d = playerDeputy();
    // L4 rotates the last slot to reach past long blocked prefixes.
    const count = d.army ? Math.min(CITY.sector, d.plans.length) : 1;
    for (let i = 0; i < count; i++) {
      const j = i + 1 === count && count < d.plans.length ? i + ((d.army?.thinks ?? 0) % (d.plans.length - i)) : i;
      const p = d.plans[j];
      const def = BDEF[p.key];
      if (!ownAffords(def.gold, def.wood) || !fixedSite(def, p.x, p.z, true)) continue;
      if (issue({ t: 'build', key: p.key, x: p.x, z: p.z, f: HUMAN })) continue;
      dropPlan(j);
      return true;
    }
    return false;
  },
};

export function settleHouse(): boolean {
  return build('house', CITY.slice);
}

export const cityAction: BrainAction = {
  base: () => CITY.priority.city,
  cons: none,
  gather(c, act) {
    const d = playerDeputy();
    if (d.level < 3 || (city.wave && !d.army && !city.attacked) || city.saving || d.reviewing) return;
    if (!city.wave || city.recover || city.attacked || (d.army && rich())) d.cursor++;
    addCandidate(c, act, 0);
  },
  run: runPlan,
};

/** L4 recruiting, its own action kind so a barracks order never takes the think's construction slot. */
export const recruitAction: BrainAction = {
  base: () => CITY.priority.army,
  cons: none,
  gather(c, act) {
    const d = playerDeputy();
    if (!d.army || city.saving || d.reviewing || saveForPost()) return;
    addCandidate(c, act, 0);
  },
  run: recruit,
};
