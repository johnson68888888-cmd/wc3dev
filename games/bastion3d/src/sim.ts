// Fixed-step simulation entry points: one step, and replaying a recorded command log from a seed.
import { type Recorded, replayer } from '@wc3dev/core';
import { bloatStep } from './bloat.ts';
import { bUpdate } from './building-step.ts';
import { BLD, BLD_HOOK } from './buildings.ts';
import { collapseAt, releaseHouse } from './collapse.ts';
import { CMD, type Cmd } from './commands.ts';
import { curseStep } from './curses.ts';
import { DEFAULT_MAP, type MapSpec } from './data/map.ts';
import { FLOW_DEF } from './data/zombies.ts';
import { detectStep } from './detect.ts';
import { EV } from './events.ts';
import { fireFightStep } from './fire-fight.ts';
import { fireStep } from './fire-spread.ts';
import { computeFlow } from './flow.ts';
import { gameUpdate, newGame } from './game.ts';
import { G } from './game-state.ts';
import { garrisonStep } from './garrison.ts';
import { FLOW } from './grid.ts';
import { heatHurtStep } from './heat-hurt.ts';
import { itemStep } from './hero.ts';
import { legendStep } from './legend.ts';
import { lightningStep } from './lightning-strike.ts';
import { noiseWake } from './noise.ts';
import { lootStep } from './pickup.ts';
import { stepProjs } from './projectiles.ts';
import { rubbleStep } from './rubble.ts';
import { RUN_PERIOD, runPop, runSettle, runStepStart } from './run-stats.ts';
import { setStep } from './set-step.ts';
import { smokeStep } from './smoke.ts';
import { smokeChokeStep } from './smoke-choke.ts';
import { solIndex } from './soldier-grid.ts';
import { crushStep } from './tree-crush.ts';
import { regrowStep } from './tree-regrow.ts';
import { uUpdate } from './unit-step.ts';
import { popUsed, uKeepPrev } from './units.ts';
import { visionStep } from './vision.ts';
import { wetStep } from './wetness.ts';
import { zUpdate } from './zombie-step.ts';
import { zIndex, zKeepPrev } from './zombies.ts';

BLD_HOOK.collapse = collapseAt;
BLD_HOOK.release = releaseHouse;

/** Fixed simulation rate; views interpolate between the previous and the current step (loop.alpha). */
export const SIM_HZ = 20;

/** One fixed simulation step. Emits events into EV; the caller presents or clears them. */
export function simStep(dt: number): void {
  G.step++;
  G.time += dt;
  runStepStart();
  zKeepPrev();
  uKeepPrev();
  zIndex();
  if (FLOW.dirty && G.time - FLOW.last >= FLOW_DEF.minGap) {
    computeFlow();
    FLOW.last = G.time;
  }
  gameUpdate(dt);
  runSettle();
  bUpdate(dt);
  runSettle();
  solIndex(); // soldiers moved by commands / spawned in bUpdate
  uUpdate(dt);
  garrisonStep(dt);
  runSettle();
  solIndex(); // soldiers moved and trained in uUpdate, garrisoned or let out
  noiseWake(); // shots and casts since the last step reach sleepers before they think
  zUpdate(dt);
  crushStep(dt);
  wetStep(dt);
  fireStep(dt);
  regrowStep();
  heatHurtStep(dt);
  fireFightStep(dt);
  rubbleStep(BLD, dt);
  lightningStep(dt);
  smokeStep(dt);
  smokeChokeStep(dt);
  runSettle();
  stepProjs(dt);
  noiseWake(); // shots and impacts from the projectile step wake sleepers now: no noise is pending between steps
  lootStep();
  itemStep(dt);
  legendStep(dt);
  curseStep(dt);
  bloatStep();
  setStep();
  runSettle();
  visionStep();
  detectStep();
  if (G.step % RUN_PERIOD === 0) runPop(popUsed());
}

/** Starts a new game on `map` and re-applies `log` (from CMD.log) for `steps` steps. Events are dropped. */
export function replayGame(
  diff: number,
  seed: number,
  log: readonly Recorded<Cmd>[],
  steps: number,
  map: MapSpec = DEFAULT_MAP,
): void {
  newGame(diff, seed, map);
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
