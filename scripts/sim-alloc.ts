// Bytes a sim step allocates: bundles a module (inlining as in the browser), runs its setup, heap-samples its steps.
// Usage: npm run alloc:sim -- <module.ts> <setup export> <step export> [--warm 1500] [--steps 400] [--top 10] [--json]
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { Session } from 'node:inspector/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    warm: { type: 'string', default: '1500' },
    steps: { type: 'string', default: '400' },
    top: { type: 'string', default: '10' },
    json: { type: 'boolean', default: false },
  },
});
const [entry, setupName, stepName] = positionals;
if (!(entry && setupName && stepName)) throw new Error('usage: npm run alloc:sim -- <module.ts> <setup> <step>');

/** The parts of a CDP sampling heap profile node read here. */
interface ProfileNode {
  callFrame: { functionName: string; lineNumber: number };
  selfSize: number;
  children: ProfileNode[];
}

/** One ESM bundle of the module and its imports: Vitest's per-module transform would change what V8 inlines. */
function bundle(): string {
  const file = path.join(mkdtempSync(path.join(tmpdir(), 'sim-alloc-')), 'sim.mjs');
  execFileSync('npx', ['rolldown', entry, '--format', 'esm', '--file', file], { stdio: 'ignore' });
  return file;
}

/** Self bytes per "function:line <- caller" over the profile. */
function sites(head: ProfileNode): Map<string, number> {
  const self = new Map<string, number>();
  const walk = (n: ProfileNode, caller: string): void => {
    const k = `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber + 1}`;
    if (n.selfSize) self.set(`${k} <- ${caller}`, (self.get(`${k} <- ${caller}`) ?? 0) + n.selfSize);
    for (const c of n.children) walk(c, k);
  };
  walk(head, '');
  return self;
}

const mod = (await import(pathToFileURL(bundle()).href)) as Record<string, (() => void) | undefined>;
const setup = mod[setupName];
const step = mod[stepName];
if (!(setup && step)) throw new Error(`${entry} must export ${setupName} and ${stepName}`);
setup();
for (let i = 0; i < Number(o.warm); i++) step();
const session = new Session();
session.connect();
await session.post('HeapProfiler.enable');
await session.post('HeapProfiler.startSampling', {
  samplingInterval: 64,
  includeObjectsCollectedByMinorGC: true,
  includeObjectsCollectedByMajorGC: true,
});
const steps = Number(o.steps);
for (let i = 0; i < steps; i++) step();
const { profile } = await session.post('HeapProfiler.stopSampling');
session.disconnect();
const self = sites(profile.head as ProfileNode);
const perStep = [...self.values()].reduce((a, b) => a + b, 0) / steps;
if (o.json) console.log(JSON.stringify({ bytesPerStep: Math.round(perStep) }));
else {
  console.log(`~${(perStep / 1024).toFixed(1)} KB per step (sampled, ${steps} steps after ${o.warm})`);
  const rows = [...self].sort((a, b) => b[1] - a[1]).slice(0, Number(o.top));
  for (const [k, v] of rows) console.log(`${(v / steps).toFixed(0).padStart(8)} B/step  ${k}`);
}
