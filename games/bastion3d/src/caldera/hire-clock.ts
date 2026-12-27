// Only the clock of the displayed clip. Combat always samples current auras, even within a step.
import { FURNACE } from '../data/caldera.ts';
import { CMD } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { soldierRate } from '../units/stat-mods.ts';
import type { Soldier } from '../units/units.ts';

function sample(s: Soldier) {
  return { step: G.step, cmds: CMD.log.length, def: s.def, boosts: G.unitBoosts, rate: soldierRate(s) };
}

const rates = new WeakMap<Soldier, ReturnType<typeof sample>>();
/** A 20 Hz battle step often spans several poses. A command while paused can change the rate too. */
export function hirePhase(s: Soldier, lag: number, active = true): number {
  let row = rates.get(s);
  // Establish the clip clock and the nearest aura when the model enters view, before a mass volley.
  if (!active && row) return 0;
  if (!row) {
    row = sample(s);
    rates.set(s, row);
  } else if (row.step !== G.step || row.cmds !== CMD.log.length || row.def !== s.def || row.boosts !== G.unitBoosts) {
    row.step = G.step;
    row.cmds = CMD.log.length;
    row.def = s.def;
    row.boosts = G.unitBoosts;
    row.rate = soldierRate(s);
  }
  if (!active) return 0;
  const rate = row.rate;
  return Math.max(0, FURNACE.contact + ((s.shotT > rate ? -s.cd : s.shotT) - lag) / rate);
}
