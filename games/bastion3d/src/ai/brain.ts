// AI brain (design/faction-ai.md 4): on its step slot it senses, lets each action list scored candidates, and runs
// the best ones that succeed. Knows no faction or game rule: a faction is a Brain object (data + actions).

import { type Candidates, type Consideration, rank, scoreRow } from './utility.ts';

/** What a brain remembers between thinks (lives in the faction's saved state). */
export interface BrainMemory {
  thinks: number;
  /** the last action run and its target (-1: none yet) */
  lastAct: number;
  lastTarget: number;
}

export const freshMemory = (): BrainMemory => ({ thinks: 0, lastAct: -1, lastTarget: -1 });

/** One kind of decision: lists candidates (target + inputs), weighs them, carries the chosen one out. */
export interface BrainAction {
  readonly base: () => number;
  readonly cons: () => readonly Consideration[];
  /** adds candidates for action index `act` (addCandidate / setInput) */
  gather(c: Candidates, act: number): void;
  /** carries out `target`; false when it couldn't (the next best candidate is tried) */
  run(target: number): boolean;
}

export interface Brain {
  /** s of sim time between thinks */
  readonly period: number;
  /** most actions run per think */
  readonly acts: number;
  /** each action kind runs at most once per think, so one busy kind can't take every slot */
  readonly once?: boolean;
  /** after a successful action: re-reads what it changed (money) before the next one runs in the same think */
  readonly after?: () => void;
  /** false: nothing to think about now (switched off, game over); reads the world into the brain's view */
  sense(): boolean;
  /** every step, thinking or not: drops intents the faction's own commands just overrode (player priority) */
  yieldStep(): void;
  readonly actions: readonly BrainAction[];
  readonly memory: () => BrainMemory;
  /** score noise 0..1 (a lower difficulty's misjudgement) and its seeded draw in [0, 1) */
  readonly jitter: number;
  readonly draw: () => number;
  /** the candidate buffer it thinks in */
  readonly cands: Candidates;
}

/** True on the steps brain slot `slot` thinks: every `period` steps, slots staggered. */
export const due = (step: number, period: number, slot: number): boolean => (step + slot) % period === 0;

/** One think: candidates from every action, scored and ranked; runs the best up to `acts` that succeed. */
export function think(b: Brain): number {
  const c = b.cands;
  const mem = b.memory();
  mem.thinks++;
  c.n = 0;
  for (let a = 0; a < b.actions.length; a++) (b.actions[a] as BrainAction).gather(c, a);
  for (let i = 0; i < c.n; i++) {
    const a = b.actions[c.act[i] as number] as BrainAction;
    const s = scoreRow(c, i, a.base(), a.cons());
    c.score[i] = b.jitter > 0 ? s * (1 + (b.draw() - 0.5) * b.jitter) : s;
  }
  rank(c);
  let done = 0;
  let ran = 0;
  for (let k = 0; k < c.n && done < b.acts; k++) {
    const i = c.order[k] as number;
    const act = c.act[i] as number;
    const target = c.target[i] as number;
    if (b.once && ran & (1 << act)) continue;
    if (!(b.actions[act] as BrainAction).run(target)) continue;
    ran |= 1 << act;
    b.after?.();
    mem.lastAct = act;
    mem.lastTarget = target;
    done++;
  }
  return done;
}
