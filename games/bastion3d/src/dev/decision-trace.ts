// Opt-in #ai diagnostics. Copy winners while their score buffers are live. Never rescore a brain or consume RNG.
import { ALLY_BRAIN } from '../ai/ally.ts';
import { type Brain, observeDecisions } from '../ai/brain.ts';
import { DEPUTY_BRAIN } from '../ai/deputy.ts';
import { HERO_BRAIN } from '../ai/hero-brain.ts';
import { HORDE_BRAIN } from '../ai/horde.ts';
import { factorOf } from '../ai/utility.ts';
import { G } from '../sim/game-state.ts';

export function factors(b: Brain, i: number): { input: number; curve: string; value: number; factor: number }[] {
  const c = b.cands;
  return b.actions[c.act[i]]
    .cons()
    .map((q) => ({ input: q.in, curve: q.curve, value: c.input[i * c.width + q.in], factor: factorOf(c, i, q) }));
}

function decision(b: Brain, i: number) {
  const c = b.cands;
  const who =
    b === DEPUTY_BRAIN
      ? 'city'
      : b === HERO_BRAIN
        ? 'hero'
        : b === HORDE_BRAIN
          ? 'horde'
          : b === ALLY_BRAIN
            ? 'ally'
            : 'test';
  return {
    step: G.step,
    who,
    thought: b.memory().thinks,
    action: c.act[i],
    target: c.target[i],
    score: c.score[i],
    factors: factors(b, i),
  };
}

const rows: ReturnType<typeof decision>[] = [];
let match = G.factions;
export function decisionLog(): readonly ReturnType<typeof decision>[] {
  if (match !== G.factions) {
    match = G.factions;
    rows.length = 0;
  }
  return rows;
}

export function recordDecisions(): () => void {
  rows.length = 0;
  observeDecisions((b, i) => {
    decisionLog();
    rows.push(decision(b, i));
  });
  return () => {
    observeDecisions();
    rows.length = 0;
  };
}

export function exportDecisions(): void {
  const link = document.createElement('a');
  const blob = new Blob([JSON.stringify(decisionLog())], { type: 'application/json' });
  link.href = URL.createObjectURL(blob);
  link.download = 'ai-decisions.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
