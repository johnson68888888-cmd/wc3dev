// Node helpers for *.bench.ts: a sim step's allocation, measured in a separate process on a bundled build.
import { execFileSync } from 'node:child_process';
import { cpus } from 'node:os';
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

/** Median ms of `refWorkMs()` on the fastest GitHub-hosted runner kind (Xeon 6975P-C), where the step budgets hold
 *  (bastion3d's siege step + flow rebuild ≈ 3.2 ms there); `npm run bench` prints this machine's figure and CPU. */
export const REF_WORK_MS = 2.6;
const REF_N = 192;
const REF_NN = REF_N * REF_N;
/** A fixed grid for the reference: about one cell in five blocked, by a hash of the cell index. */
const refBlocked = Uint8Array.from({ length: REF_NN }, (_, i) => +(Math.imul(i, 2654435761) >>> 24 < 52));
const refDist = new Float32Array(REF_NN);
const refRing = new Int32Array(64);
const refLink = new Int32Array(REF_NN * 8);
const refCell = new Int32Array(REF_NN * 8);
const refKey = new Float32Array(REF_NN * 8);
const REF_STEP = [1, -1, REF_N, -REF_N, REF_N + 1, REF_N - 1, 1 - REF_N, -1 - REF_N];
const REF_LEN = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];
let refCount = 0;
let refSize = 0;
function refPush(d: number, c: number): void {
  const s = Math.floor(d) & 63;
  refKey[refCount] = d;
  refCell[refCount] = c;
  refLink[refCount] = refRing[s];
  refRing[s] = refCount++;
  refSize++;
}
function refRelax(c: number, d: number): void {
  for (let k = 0; k < 8; k++) {
    const nc = c + REF_STEP[k];
    if (nc < 0 || nc >= REF_NN || refBlocked[nc]) continue;
    const nd = Math.fround(d + REF_LEN[k]);
    if (nd >= refDist[nc]) continue;
    refDist[nc] = nd;
    refPush(nd, nc);
  }
}
/**
 * One pass of the reference: Dial's Dijkstra over the fixed grid from its centre, the kind of work a flow field
 * and a sim step do (scattered typed-array reads and writes, branchy neighbour tests, float math). Frozen: it
 * compares machines, not code, so nothing of a game runs in it and it never changes with one.
 */
function refPass(): void {
  refDist.fill(Number.POSITIVE_INFINITY);
  refRing.fill(-1);
  refCount = 0;
  refSize = 0;
  const start = (REF_N >> 1) * (REF_N + 1);
  refDist[start] = 0;
  refPush(0, start);
  for (let b = 0; refSize > 0; b++) {
    for (let e = refRing[b & 63]; e >= 0; e = refRing[b & 63]) {
      refRing[b & 63] = refLink[e];
      refSize--;
      if (refKey[e] <= refDist[refCell[e]]) refRelax(refCell[e], refKey[e]);
    }
  }
}
const SCATTER_N = 1 << 16;
const scatterA = new Float64Array(SCATTER_N);
const scatterIdx = Int32Array.from({ length: SCATTER_N }, (_, i) => Math.imul(i, 2654435761) >>> 16);
/** The other half of the reference: scattered float read-modify-writes over a 512 KB array (cache-bound). */
function refScatter(): void {
  for (let k = 0; k < 16; k++) {
    for (let i = 0; i < SCATTER_N; i++) {
      const j = scatterIdx[i];
      scatterA[j] = scatterA[j] * 0.5 + i;
    }
  }
}
/** Median ms of the reference workload (`refPass` + `refScatter`). Compares machines, not code: the two halves
 *  weigh CPU kinds differently (on CI's AMD EPYC 7763 the scatter is 2× slower than on Xeon 6975P, the search only
 *  1.2×) and their sum follows the siege bench across the runner kinds. */
export function refWorkMs(): number {
  const runs: number[] = [];
  // the first runs warm V8 up (interpreted, then optimized); the median of the rest is the figure
  for (let r = 0; r < 41; r++) {
    const t = performance.now();
    refPass();
    refScatter();
    if (r >= 10) runs.push(performance.now() - t);
  }
  runs.sort((x, y) => x - y);
  return runs[runs.length >> 1];
}

/** How much slower this machine is than the one the budgets were set on (≥ 1: a faster machine keeps the budget).
 *  Time budgets are multiplied by it, so a slow CI runner does not fail a step that fits on the reference. */
export function machineScale(): number {
  const ms = refWorkMs();
  console.log(
    `reference workload ${ms.toFixed(2)} ms on ${cpus()[0]?.model ?? '?'} (budget machine ${REF_WORK_MS} ms)`,
  );
  return Math.max(1, ms / REF_WORK_MS);
}
