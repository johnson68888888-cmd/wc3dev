// Fixed-step simulation entry points: one step, and replaying a recorded command log from a seed.

import { type Recorded, replayer } from '@wc3dev/core';
import { aiStep } from '../ai/ai-step.ts';
import { controlStep } from '../ai/control.ts';
import { deputyFell } from '../ai/deputy.ts';
import { industryStep } from '../ai/horde-orders.ts';
import { mutationStep } from '../ai/horde-research.ts';
import { hordePlan, hordePrepare, hordeQueue, hordeSeal, planMains } from '../ai/horde-wave.ts';
import { crushStep } from '../boss/tree-crush.ts';
import { bUpdate } from '../buildings/building-step.ts';
import { BLD_HOOK } from '../buildings/buildings.ts';
import { collapseAt, releaseHouse } from '../buildings/collapse.ts';
import { garrisonStep } from '../buildings/garrison.ts';
import { researchStep } from '../buildings/research.ts';
import { rotStep } from '../buildings/rot.ts';
import { scoutStep } from '../buildings/scout.ts';
import { furnaceStep } from '../caldera/combat.ts';
import { GEAR_AUTO } from '../data/loot.ts';
import { DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import { DEFAULT_RULES, type GameRules } from '../data/rules.ts';
import { FLOW_DEF } from '../data/zombies.ts';
import { fireStep } from '../fire/fire-spread.ts';
import { gearAutoStep } from '../gear/automation.ts';
import { legendStep } from '../gear/legend.ts';
import { lootStep } from '../gear/pickup.ts';
import { runeStep } from '../gear/runes.ts';
import { setStep } from '../gear/set-step.ts';
import { ghoulRefresh } from '../heroes/ghouls.ts';
import { itemStep } from '../heroes/hero.ts';
import { RUN_PERIOD, runSample, runSettle, runStepStart } from '../meta/run-stats.ts';
import { streakStep } from '../meta/tech-bonuses.ts';
import { mapStep } from '../scenario/triggers.ts';
import '../arcane/house.ts';
import '../calamity/step.ts';
import '../sky/step.ts';
import '../tide/step.ts';
import { stagStep } from '../thornwood/stag.ts';
import { regrowStep } from '../trees/tree-regrow.ts';
import { prepareContacts } from '../units/army-contacts.ts';
import { stepProjs } from '../units/projectiles.ts';
import { regenStep } from '../units/regen.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { troopBlows } from '../units/troop-blows.ts';
import { uStuckReset } from '../units/unit-orders.ts';
import { uUpdate } from '../units/unit-step.ts';
import { popUsed, uKeepPrev } from '../units/units.ts';
import { unsealedStep } from '../unsealed/unsealed-step.ts';
import { lightningStep } from '../weather/lightning-strike.ts';
import { wetStep } from '../weather/wetness.ts';
import { computeFlow } from '../world/flow.ts';
import { FLOW } from '../world/grid.ts';
import { visionStep } from '../world/vision.ts';
import { bloatStep } from '../zombies/bloat.ts';
import { noiseWake } from '../zombies/noise.ts';
import { WAVE_HOOK } from '../zombies/squads.ts';
import { zUpdate } from '../zombies/zombie-step.ts';
import { zIndex, zKeepPrev } from '../zombies/zombies.ts';
import { CMD, type Cmd } from './commands.ts';
import { EV } from './events.ts';
import { HUMAN } from './faction.ts';
import { gameUpdate, newGame } from './game.ts';
import { G } from './game-state.ts';

prepareContacts();
BLD_HOOK.collapse = collapseAt;
BLD_HOOK.release = releaseHouse;
BLD_HOOK.fell = deputyFell;
WAVE_HOOK.prepare = hordePrepare;
WAVE_HOOK.plan = hordePlan;
WAVE_HOOK.queue = hordeQueue;
WAVE_HOOK.seal = hordeSeal;
WAVE_HOOK.mains = planMains;

/** Fixed simulation rate; views interpolate between the previous and the current step (loop.alpha). */
export const SIM_HZ = 20;

/** The field bosses choose and carry out their skills. */
function lordStep(dt: number): void {
  if (G.furnace) furnaceStep(G.furnace, dt);
  if (G.stag) stagStep(G.stag, dt);
}

/** One fixed simulation step. Emits events into EV; the caller presents or clears them. */
export function simStep(dt: number, runAI: typeof aiStep = aiStep): void {
  G.step++;
  G.time += dt;
  runStepStart();
  zKeepPrev();
  uKeepPrev();
  uStuckReset();
  zIndex();
  if (FLOW.dirty && G.time - FLOW.last >= FLOW_DEF.minGap) {
    computeFlow();
    FLOW.last = G.time;
  }
  gameUpdate(dt);
  runSettle();
  bUpdate(dt);
  researchHorde(dt);
  researchStep(dt);
  runAI(dt); // after buildings: repairs and rebuilds see this step's damage
  runSettle();
  solIndex(); // soldiers moved by commands / spawned in bUpdate
  uUpdate(dt);
  regenStep(dt);
  garrisonStep(dt);
  runSettle();
  solIndex(); // soldiers moved and trained in uUpdate, garrisoned or let out
  noiseWake(); // shots and casts since the last step reach sleepers before they think
  lordStep(dt);
  zUpdate(dt);
  crushStep(dt);
  wetStep(dt);
  fireStep(dt);
  rotStep(dt);
  regrowStep();
  lightningStep(dt);
  mapStep(dt);
  runSettle();
  stepProjs(dt);
  noiseWake(); // shots and impacts from the projectile step wake sleepers now: no noise is pending between steps
  lootStep();
  if (G.step % Math.round(SIM_HZ * GEAR_AUTO.period) === 0) gearAutoStep();
  combatEffects(dt);
  runSettle();
  visionStep();
  scoutStep();
  controlStep(SIM_HZ);
  ghoulRefresh(); // last: Ghoul stats follow this step's knight, as a save taken now would rebuild them
  if (G.step % RUN_PERIOD === 0) runSample(popUsed(HUMAN));
}

/** Starts a new game on `map` and re-applies `log` (from CMD.log) for `steps` steps. Events are dropped. */
export function replayGame(
  diff: number,
  seed: number,
  log: readonly Recorded<Cmd>[],
  steps: number,
  map: MapSpec = DEFAULT_MAP,
  rules: GameRules = DEFAULT_RULES,
): void {
  newGame(diff, seed, map, rules);
  const feed = replayer(log);
  const push = (c: Cmd) => CMD.push(c);
  for (let i = 0; i < steps; i++) {
    feed(G.step, push);
    CMD.flush(G, G.step);
    simStep(1 / SIM_HZ);
    EV.clear();
  }
  feed(G.step, push);
  CMD.flush(G, G.step);
}
function combatEffects(dt: number): void {
  runeStep();
  itemStep(dt);
  legendStep(dt);
  streakStep(dt);
  bloatStep();
  setStep();
  if (G.troopWar.queue.length) troopBlows();
}

function researchHorde(dt: number) {
  unsealedStep(dt);
  mutationStep(dt);
  industryStep(dt);
}
