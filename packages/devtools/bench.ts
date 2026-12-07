// Node helpers for *.bench.ts: a sim step's allocation, measured in a separate process on a bundled build.
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');

/** What `simAllocBytes` measures: a module (path from the repo root) exporting a setup and a step function. */
export interface SimAllocTarget {
  module: string;
  setup: string;
  step: string;
  /** Steps run before sampling: small sims need many to reach V8's optimizing tier (default 1500). */
  warm?: number;
}

/** Sampled bytes one step allocates, and the heaviest allocation sites as text lines (for a failing assertion's
 *  message: which function allocates, on the machine that ran it). `npm run alloc:sim -- … --json`. */
export function simAllocBytes(t: SimAllocTarget): { bytes: number; top: string } {
  const args = ['scripts/sim-alloc.ts', t.module, t.setup, t.step, '--json', '--warm', String(t.warm ?? 1500)];
  const out = execFileSync('node', args, { cwd: ROOT, encoding: 'utf8' });
  const r = JSON.parse(out) as { bytesPerStep: number; top: string[] };
  return { bytes: r.bytesPerStep, top: `node ${process.version}, heaviest sites:\n${r.top.join('\n')}` };
}

/** Median ms of the reference workload on the machine the step budgets were set on (a GitHub-hosted runner of the
 *  faster kind; `npm run bench` prints this machine's figure). */
export const REF_WORK_MS = 1;
/** Median ms of a fixed reference workload: scattered typed-array reads and writes with float math, the kind of work
 *  a sim step and a flow field do. Compares machines, not code: nothing of the game runs in it. */
export function refWorkMs(): number {
  const n = 1 << 16;
  const a = new Float64Array(n);
  const idx = new Int32Array(n);
  for (let i = 0; i < n; i++) idx[i] = Math.imul(i, 2654435761) >>> 16;
  const runs: number[] = [];
  // the first runs warm V8 up (interpreted, then optimized); the median of the rest is the figure
  for (let r = 0; r < 41; r++) {
    const t = performance.now();
    for (let k = 0; k < 16; k++) {
      for (let i = 0; i < n; i++) {
        const j = idx[i];
        a[j] = a[j] * 0.5 + i;
      }
    }
    if (r >= 10) runs.push(performance.now() - t);
  }
  runs.sort((x, y) => x - y);
  return runs[runs.length >> 1];
}

/** How much slower this machine is than the one the budgets were set on (≥ 1: a faster machine keeps the budget).
 *  Time budgets are multiplied by it, so a slow CI runner does not fail a step that fits on the reference. */
export function machineScale(): number {
  const ms = refWorkMs();
  console.log(`reference workload ${ms.toFixed(3)} ms`);
  return Math.max(1, ms / REF_WORK_MS);
}
