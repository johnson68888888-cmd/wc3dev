// fogFill on the largest map's texture (FOG_N²) with a random explored / visible grid, against a per-texel budget.
// Run: npm run bench -- fog-fill.
import { machineScale } from '@wc3dev/devtools/bench';
import { expect, test } from 'vitest';
import { FOG_N, fogFill } from './fog-fill.ts';

/** Desktop budget per refill, ms: ≈ 3× the time measured on the reference machine (0.006 ms). */
const FILL_BUDGET_MS = 0.02;

test('fogFill, largest map, fog on', async ({ bench }) => {
  const vn = FOG_N;
  let seed = 1;
  const rnd = (): number => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const ex = Uint8Array.from({ length: vn * vn }, () => +(rnd() < 0.6));
  const vis = Uint8Array.from({ length: vn * vn }, () => +(rnd() < 0.3));
  const out = new Uint8Array(FOG_N * FOG_N);
  const budget = FILL_BUDGET_MS * machineScale();
  const ms = (await bench('fogFill', () => fogFill(out, FOG_N, vn, ex, vis, false)).run({ time: 1000 })).latency.p50;
  console.log(`fogFill ${FOG_N}²: ${ms.toFixed(4)} ms (median), budget ${budget.toFixed(3)} ms`);
  expect(ms).toBeLessThan(budget);
}, 30_000);
