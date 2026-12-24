// The five calamities at once in the middle of a siege, against the same siege without them. Run: npm run bench.
import { machineScale, simAllocBytes } from '@wc3dev/devtools/bench';
import { expect, test } from 'vitest';
import { calamitySiege, calamityStep } from '../dev/calamity-siege-fixture.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { HUNTERS } from './roll.ts';
import { kindred } from './war-mind.ts';

/** Seconds of the assault that are timed. */
const TIMED = 55;
/** Of one 20 Hz step: ms, as every siege (docs/rules/performance.md). */
const BUDGET_MS = 4;
/** Bytes a step may allocate while they storm, which lasts a few minutes of a match at the most. */
const BUDGET_BYTES = 112 * 1024;

function time(five: boolean) {
  calamitySiege(five);
  const ms: number[] = [];
  const moves = new Set<string>();
  for (let i = 0; i < TIMED * SIM_HZ; i++) {
    for (const m of kindred()) moves.add(`${m.form} ${m.clip}`);
    const t = performance.now();
    calamityStep();
    ms.push(performance.now() - t);
  }
  ms.sort((a, b) => a - b);
  const at = (q: number): number => ms[Math.floor((ms.length - 1) * q)];
  return { p50: at(0.5), p95: at(0.95), max: at(1), moves };
}

test('five calamities storm a city in the middle of a siege', () => {
  const scale = machineScale();
  const without = time(false);
  const all = time(true);
  expect(kindred()).toHaveLength(5);
  expect(new Set(HUNTERS.map((m) => m.hand.lens.k)).size).toBeGreaterThan(2);
  const say = (o: typeof all): string => [o.p50, o.p95, o.max].map((v) => v.toFixed(2)).join(' / ');
  console.log(`five: ${say(all)} ms, without them ${say(without)} (p50 / p95 / max; scale ${scale.toFixed(2)})`);
  console.log(`five: ${[...all.moves].join(', ')}`);
  expect(all.p50).toBeLessThan(BUDGET_MS * scale);
}, 120_000);

test('what they allocate a step', () => {
  const module = new URL('../dev/calamity-siege-fixture.ts', import.meta.url).pathname;
  const { bytes, top } = simAllocBytes({ module, setup: 'calamitySiege', step: 'calamityStep', warm: 1100 });
  console.log(`five: ${(bytes / 1024).toFixed(1)} KB a step\n${top}`);
  expect(bytes).toBeLessThan(BUDGET_BYTES);
}, 120_000);
