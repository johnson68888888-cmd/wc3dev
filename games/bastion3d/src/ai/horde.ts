// The horde commander (design/faction-ai.md 6.3): a Brain of the horde faction. When a wave starts it ranks the open
// sides by the weakest known defence, what stands there and a change from last time (horde-wave.ts queues the wave
// from the picks); between waves it sends each holding squad in once it has gathered outside the known guns' reach,
// and, as the whole faction, raises its buildings (horde-raise.ts).

import { HORDE, HORDE_CHARGE, HORDE_IN, HORDE_SIDE } from '../data/ai.ts';
import { FACTION } from '../data/factions.ts';
import { G } from '../sim/game-state.ts';
import { SR } from '../sim/sim-rng.ts';
import { HOLD, SQUADS } from '../zombies/squads.ts';
import type { Brain, BrainAction } from './brain.ts';
import type { Horde } from './faction-state.ts';
import { openSides } from './horde-cmd.ts';
import { directIndustry } from './horde-director.ts';
import { guardNests } from './horde-guard.ts';
import { musterStep } from './horde-muster.ts';
import { MUTATE } from './horde-mutation.ts';
import { planRow, sensePlan } from './horde-plan.ts';
import { RAISE_ACTS } from './horde-raise.ts';
import {
  rallyFor,
  SIDE_FIRE,
  senseArmy,
  senseSeen,
  senseSides,
  senseSquads,
  squadReady,
  WORTH,
} from './horde-sense.ts';
import { horde, hordeRow } from './horde-state.ts';
import { raid, surge } from './horde-troops.ts';
import { issue } from './issue.ts';
import { addCandidate, type Candidates, createCandidates, setInput } from './utility.ts';

const H = FACTION.horde;
const { weak: WEAK, value: VALUE, fresh: FRESH } = HORDE_IN;

/** Non-zero while a wave is being planned (only side picks are candidates then). */
export const PLANNING = { wave: 0 };

const pick: BrainAction = {
  base: () => HORDE_SIDE.base,
  cons: () => HORDE_SIDE.cons,
  gather(c, act) {
    const h = horde();
    if (!PLANNING.wave || !h) return;
    senseSides(h);
    const open = openSides();
    let fire = 0;
    let worth = 0;
    for (const s of open) {
      fire = Math.max(fire, guard(h, s));
      worth = Math.max(worth, WORTH[s] as number);
    }
    for (const s of open) {
      const row = addCandidate(c, act, s);
      if (row < 0) return;
      setInput(c, row, WEAK, fire > 0 ? 1 - guard(h, s) / fire : 1);
      setInput(c, row, VALUE, worth > 0 ? (WORTH[s] as number) / worth : 0);
      setInput(c, row, FRESH, s === h.last ? 0 : 1);
    }
  },
  run: (side) => issue({ t: 'horde', op: 'pick', side, f: H }) === '',
};

/** A side's known defence: its towers' fire and the army fire the horde remembers there. */
const guard = (h: Horde, s: number): number => (SIDE_FIRE[s] as number) + (h.army[s] as number) * HORDE.armyWeight;

const charge: BrainAction = {
  base: () => HORDE_CHARGE.base,
  cons: () => HORDE_CHARGE.cons,
  gather(c, act) {
    const h = horde();
    if (PLANNING.wave || !h) return;
    for (let q = 0; q < SQUADS; q++) if (squadReady(h, q) && addCandidate(c, act, q) < 0) return;
  },
  run: (sq) => issue({ t: 'horde', op: 'charge', sq, f: H }) === '',
};

/** Reads the plan's phase; entering an all-in phase throws every essence into one last raid. */
function senseStage(h: Horde): void {
  const was = h.stage;
  sensePlan(h);
  if (h.stage > was && planRow().allIn) raid(0);
}

/** Holding squads move their line out when new guns come to light (the commander's knowledge only grows). */
function moveLines(): void {
  const h = horde();
  if (!h) return;
  senseSides(h);
  for (const s of h.sq) if (s.hold && s.nest === undefined) s.rally = Math.max(s.rally, rallyFor(s.side));
}

/** A building action, quiet while a wave is being planned (only side picks are candidates then). */
const between = (a: BrainAction): BrainAction => ({
  ...a,
  gather(c, act) {
    if (!PLANNING.wave) a.gather(c, act);
  },
});

const CANDS: Candidates = createCandidates(40, 3);

export const HORDE_BRAIN: Brain = {
  get period() {
    return hordeRow().think;
  },
  acts: 4,
  sense() {
    const h = horde();
    if (!h || G.over) return false;
    senseSeen(h);
    senseArmy(h);
    senseSquads();
    if (h.full) {
      senseStage(h);
      if (G.time >= 10) directIndustry(h);
    }
    moveLines();
    return true;
  },
  yieldStep() {
    const h = horde();
    if (h?.full) {
      surge();
      guardNests();
      musterStep(h);
    }
    for (let q = 0; q < SQUADS; q++) {
      const s = h?.sq[q];
      HOLD[q + 1] = s?.hold ? s.rally : -1;
    }
  },
  actions: [pick, charge, ...RAISE_ACTS.map(between), between(MUTATE)],
  memory: () => G.factions[H].mem,
  get jitter() {
    return hordeRow().jitter;
  },
  draw: () => SR.ai(),
  cands: CANDS,
};
