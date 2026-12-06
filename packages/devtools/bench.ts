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

/** Sampled bytes one step allocates (`npm run alloc:sim -- <module> <setup> <step> --json`). */
export function simAllocBytes(t: SimAllocTarget): number {
  const args = ['scripts/sim-alloc.ts', t.module, t.setup, t.step, '--json', '--warm', String(t.warm ?? 1500)];
  const out = execFileSync('node', args, { cwd: ROOT, encoding: 'utf8' });
  return (JSON.parse(out) as { bytesPerStep: number }).bytesPerStep;
}
