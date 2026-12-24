// Achievements across games: pure check of a finished game's numbers against data/achievements.ts (the unlocked ids
// live in the legacy record, settled by legacy.ts).
import { ACHIEVEMENTS, type AchDef, type AchKind } from '../data/achievements.ts';
import { DIFFICULTIES } from '../data/game.ts';
import { Q } from '../data/quality.ts';
import { G } from '../sim/game-state.ts';
import { lastChapter } from '../unsealed/seal.ts';
import { RS, RUN } from './run-stats.ts';

/** The numbers of a finished game that achievements read. */
export interface RunFacts {
  win: boolean;
  /** G.diff: the difficulty multiplier */
  diff: number;
  /** The last chapter of hell was played out (unsealed/seal.ts). */
  finale: boolean;
  kills: number;
  lost: number;
  legendary: number;
}

const PREDICATE: Record<AchKind, (f: RunFacts, n: number) => boolean> = {
  win: (f) => f.win,
  winDiff: (f, n) => f.win && f.diff >= DIFFICULTIES[n].v,
  finale: (f, n) => f.win && f.finale && f.diff >= DIFFICULTIES[n].v,
  kills: (f, n) => f.kills >= n,
  noLoss: (f) => f.win && f.lost === 0,
  legendary: (f, n) => f.legendary >= n,
};

/** The current game's facts. */
export const runFacts = (win: boolean): RunFacts => ({
  win,
  diff: G.diff,
  finale: lastChapter(),
  kills: G.kills,
  lost: RUN[RS.lost],
  legendary: RUN[RS.item + Q.orange],
});

/** Ids of the achievements `f` earns that are not in `have` yet. */
export function check(f: RunFacts, have: readonly string[]): string[] {
  return ACHIEVEMENTS.filter((a: AchDef) => !have.includes(a.id) && PREDICATE[a.kind](f, a.n)).map((a) => a.id);
}

/** The name of achievement `id`. */
export const achName = (id: string): string => ACHIEVEMENTS.find((a) => a.id === id)?.name ?? id;
