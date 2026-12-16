// A push (design/autopilot.md): by day a massed army, past each squad's home guard, marches on a nest it scouted,
// else the nearest camp it outguns, when every marcher can be back before the next wave.
import { BLD } from '../buildings/buildings.ts';
import { HORDE } from '../data/ai.ts';
import { ARMY as A, PHASE } from '../data/army.ts';
import { HERO_AI } from '../data/hero-ai.ts';
import { HUMAN, isEnemy } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { soldierPower } from '../units/power.ts';
import { SOL } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import type { ArmyState } from './army-state.ts';
import { CAMP_POWER } from './camp-power.ts';
import { travel } from './commander.ts';
import { playerDeputy } from './control-state.ts';
import { rich } from './deputy-recruit.ts';

const own = (i: number): boolean => {
  const s = SOL[i];
  return s.alive && s.ai && !s.def.hero && s.f === HUMAN;
};

/** The army's power when it is massed (power past A.push.power, and a rich city or a near-full population), else 0. */
export function massed(): number {
  let power = 0;
  let pop = 0;
  for (let i = 0; i < SOL.length; i++) {
    if (!own(i)) continue;
    pop += SOL[i].def.pop;
    power += soldierPower(SOL[i]);
  }
  const full = pop >= A.push.share * A.population[playerDeputy().style];
  return power >= A.push.power && (rich() || full) ? power : 0;
}

function inTime(x: number, z: number): boolean {
  const time = G.nextWave - G.time - HERO_AI.fight;
  for (let i = 0; i < SOL.length; i++) if (own(i) && travel(SOL[i], x, z) > time) return false;
  return true;
}

const far = (x: number, z: number): number => (x - CAMP.x) ** 2 + (z - CAMP.z) ** 2;

function nearestNest(): number {
  let best = -1;
  let d = Number.POSITIVE_INFINITY;
  if (G.diff < HORDE.fullFrom) return best;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (!b.alive || !b.seen || b.def.key !== 'nest' || !isEnemy(HUMAN, b.f) || far(b.x, b.z) >= d) continue;
    if (!inTime(b.x, b.z)) continue;
    best = i;
    d = far(b.x, b.z);
  }
  return best;
}

function nearestCamp(power: number): number {
  let best = -1;
  let d = Number.POSITIVE_INFINITY;
  for (let i = 0; i < G.camps.length; i++) {
    const c = G.camps[i];
    if (!c.left || (CAMP_POWER[c.tier] as number) * A.push.edge > power || far(c.x, c.z) >= d) continue;
    if (!inTime(c.x, c.z)) continue;
    best = i;
    d = far(c.x, c.z);
  }
  return best;
}

/** After the escort plan: a massed army by day marches in force, on a scouted nest first (over the hero's camp),
 *  else with the hero to its camp, else on the nearest camp it outguns. */
export function pushPlan(a: ArmyState): void {
  a.push = false;
  if (a.phase !== PHASE.grow || G.night) return;
  const power = massed();
  if (!power) return;
  if (a.nest < 0) {
    const nest = nearestNest();
    if (nest >= 0) {
      a.nest = nest;
      a.camp = -1;
    }
  }
  if (a.nest < 0 && a.camp < 0) a.camp = nearestCamp(power);
  a.push = a.nest >= 0 || a.camp >= 0;
}
