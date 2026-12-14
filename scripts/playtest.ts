// Balance runs: whole games played by a game's scripted player over seeds × difficulties, in parallel, as a table.
// Usage: npm run playtest -- [--seeds 1-8] [--diffs 0.6,1,1.5,2.2] [--game bastion3d] [--variant <game's choice, e.g. a
// hero kind>] [--json out.json]
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { bundle } from './bundle.ts';
import { type Report, summary } from './playtest-table.ts';

interface Job {
  file: string;
  seed: number;
  diff: number;
  variant?: string;
}
type Play = (seed: number, diff: number, variant?: string) => Report;

if (!isMainThread) {
  const { file, seed, diff, variant } = workerData as Job;
  const mod = (await import(pathToFileURL(file).href)) as { playGame: Play };
  parentPort?.postMessage(mod.playGame(seed, diff, variant));
} else await main();

function range(s: string): number[] {
  const [a, b] = s.split('-').map(Number);
  return Array.from({ length: (b ?? a) - a + 1 }, (_, i) => a + i);
}

/** Runs the jobs on up to `n` workers at once, in order of the results' jobs. */
async function runAll(jobs: Job[], n: number): Promise<Report[]> {
  const out: Report[] = new Array(jobs.length);
  let next = 0;
  const lane = async (): Promise<void> => {
    while (next < jobs.length) {
      const k = next++;
      const w = new Worker(new URL(import.meta.url), { workerData: jobs[k] });
      const { promise, resolve, reject } = Promise.withResolvers<Report>();
      w.once('message', resolve);
      w.once('error', reject);
      out[k] = await promise;
      await w.terminate();
      process.stderr.write('.');
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, jobs.length) }, lane));
  process.stderr.write('\n');
  return out;
}

async function main(): Promise<void> {
  const { values: o } = parseArgs({
    options: {
      seeds: { type: 'string', default: '1-8' },
      diffs: { type: 'string', default: '0.6,1,1.5,2.2' },
      game: { type: 'string', default: 'bastion3d' },
      variant: { type: 'string' },
      json: { type: 'string' },
    },
  });
  const file = await bundle(`games/${o.game}/src/dev/playtest.ts`, 'playtest');
  const diffs = o.diffs.split(',').map(Number);
  const jobs = diffs.flatMap((diff) => range(o.seeds).map((seed) => ({ file, seed, diff, variant: o.variant })));
  const reports = await runAll(jobs, availableParallelism());
  if (o.json) writeFileSync(o.json, JSON.stringify(reports));
  for (const diff of diffs) console.log(summary(reports.filter((r) => r.diff === diff)));
}
