// A push (design/autopilot.md): by day a massed army, past each squad's home guard, marches on a nest it scouted,
// else the nearest camp it outguns, when every marcher can be back before the next wave. After the last wave, once
// the final boss is down and no wall is breached, the army marches on the nearest scouted nest or hive even at night.

import { finalBossDown } from '../boss/hell.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { HORDE } from '../data/ai.ts';
import { ARMY as A, PHASE } from '../data/army.ts';
import { HELL } from '../data/game.ts';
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
import { expedition, fieldPower, recalling, watchSiege } from './siege.ts';

const own = (i: number): boolean => {
  const s = SOL[i];
  return s.alive && s.ai && !s.def.hero && s.f === HUMAN;
};

function armyPower(): number {
  let power = 0;
  for (let i = 0; i < SOL.length; i++) if (own(i)) power += soldierPower(SOL[i]);
  return power;
}

/** The army's power when it is massed (power past A.push.power, and a rich city or a near-full population), else 0. */
export function massed(): number {
  let pop = 0;
  for (let i = 0; i < SOL.length; i++) if (own(i)) pop += SOL[i].def.pop;
  const power = armyPower();
  const full = pop >= A.push.share * A.population[playerDeputy().style];
  return power >= A.push.power && (rich() || full) ? power : 0;
}

function inTime(x: number, z: number): boolean {
  const time = G.nextWave - G.time - HERO_AI.fight;
  for (let i = 0; i < SOL.length; i++) if (own(i) && travel(SOL[i], x, z) > time) return false;
  return true;
}

const far = (x: number, z: number): number => (x - CAMP.x) ** 2 + (z - CAMP.z) ** 2;

/** The nearest enemy nest it scouted that every marcher reaches in time; in the last stand the hive too, any time. */
function nearestNest(last: boolean): number {
  let best = -1;
  let d = Number.POSITIVE_INFINITY;
  if (G.diff < HORDE.fullFrom) return best;
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    const key = b.def.key === 'nest' || (last && b.def.key === 'hive');
    if (!b.alive || !b.seen || !key || !isEnemy(HUMAN, b.f) || far(b.x, b.z) >= d) continue;
    if (!last && !inTime(b.x, b.z)) continue;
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
    if (c.chief || !c.left || (CAMP_POWER[c.tier] as number) * A.push.edge > power || far(c.x, c.z) >= d) continue;
    if (!inTime(c.x, c.z)) continue;
    best = i;
    d = far(c.x, c.z);
  }
  return best;
}

/** After the last wave with the final boss down and no breach: the army marches out whatever the hour. */
function lastStand(a: ArmyState): boolean {
  return G.finalSpawned && finalBossDown() && a.breach < 0 && G.diff >= HORDE.fullFrom;
}

/** The army answers to its target alone, not to dusk or the next wave: the last stand, or a storm of the hive. */
export const unleashed = (a: ArmyState): boolean => lastStand(a) || a.siege.storm;

/** Endless play is won only at the hive: a city that outlived Hell's own waves masses its field army and storms it.
 *  No scout gets through the siege by then: the army follows the waves' trail back to where they come from. */
function stormPlan(a: ArmyState): boolean {
  const w = a.siege;
  const hive = G.rules.endless && !recalling(a) ? BLD.findIndex(enemyHive) : -1;
  const field = hive < 0 ? 0 : fieldPower(a);
  w.storm = w.storm ? field >= A.storm.power * A.storm.keep : ready(a, field);
  if (!w.storm) return false;
  a.camp = -1;
  a.nest = hive;
  a.push = true;
  return true;
}
/** Strong, mostly unhurt, by day, and no enemy near any side: an army that breaks out of a siege is spent at the gate. */
const ready = (a: ArmyState, field: number): boolean =>
  G.wave >= HELL.waves &&
  a.phase === PHASE.grow &&
  !G.night &&
  a.sides.every((s) => !s.pressure) &&
  field >= Math.max(A.storm.power, armyPower() * A.storm.fit);
const enemyHive = (b: Building): boolean => b.alive && b.def.key === 'hive' && isEnemy(HUMAN, b.f);

/** In the last stand count soldiers who can actually march on a scouted nest or hive. */
function standPlan(a: ArmyState): void {
  a.camp = -1;
  a.nest = expedition(a) ? nearestNest(true) : -1;
  a.push = a.nest >= 0;
}

/** After the escort plan: a massed army by day marches in force, on a scouted nest first (over the hero's camp),
 *  else with the hero to its camp, else on the nearest camp it outguns; in the last stand see standPlan. */
export function pushPlan(a: ArmyState): void {
  choose(a);
  watchSiege(a);
}

function choose(a: ArmyState): void {
  a.push = false;
  if (lastStand(a)) {
    standPlan(a);
    return;
  }
  if (stormPlan(a)) return;
  if (a.phase !== PHASE.grow || G.night) return;
  const power = massed();
  if (!power) return;
  if (a.nest < 0) {
    const nest = nearestNest(false);
    if (nest >= 0) {
      a.nest = nest;
      a.camp = -1;
    }
  }
  if (a.nest < 0 && a.camp < 0) a.camp = nearestCamp(power);
  a.push = a.nest >= 0 || a.camp >= 0;
}
