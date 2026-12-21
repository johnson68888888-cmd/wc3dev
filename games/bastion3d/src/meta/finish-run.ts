// Live game settlement. A delegated run still shows its own score and pays shards.
import { delegatedRun } from '../ai/control-state.ts';
import { recordBest } from '../app/prefs.ts';
import { bestRev, endScore } from '../hud/state.ts';
import { G } from '../sim/game-state.ts';
import { settleRun } from './legacy.ts';
import { runScore } from './run-stats.ts';

export function finishRun(win: boolean): void {
  settleRun(win);
  const score = runScore(win);
  const fresh = !G.rules.dayCycle && !delegatedRun() && recordBest(G.map, G.diff, score);
  endScore.value = { score, fresh };
  if (fresh) bestRev.value++;
}
