// Bytes a sim step allocates: bundles a module (inlining as in the browser), runs its setup, heap-samples its steps.
// Usage: npm run alloc:sim -- <module.ts> <setup export> <step export> [--warm 1500] [--steps 400] [--top 10] [--json]
import { mkdtempSync } from 'node:fs';
import { Session } from 'node:inspector/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { build } from 'vite';
import { heapSites, type ProfileNode } from './profile-sites.ts';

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

/** One ESM bundle of the module and its imports: Vitest's per-module transform would change what V8 inlines. */
async function bundle(): Promise<string> {
  const outDir = mkdtempSync(path.join(tmpdir(), 'sim-alloc-'));
  await build({
    configFile: false,
    logLevel: 'silent',
    ssr: { noExternal: true },
    build: { ssr: entry, outDir, minify: false, rolldownOptions: { output: { entryFileNames: 'sim.mjs' } } },
  });
  return path.join(outDir, 'sim.mjs');
}

const mod = (await import(pathToFileURL(await bundle()).href)) as Record<string, (() => void) | undefined>;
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
const { self, total } = heapSites(profile.head as ProfileNode);
const perStep = total / steps;
const rows = [...self].sort((a, b) => b[1] - a[1]).slice(0, Number(o.top));
const top = rows.map(([k, v]) => `${(v / steps).toFixed(0).padStart(8)} B/step  ${k}`);
if (o.json) console.log(JSON.stringify({ bytesPerStep: Math.round(perStep), top }));
else {
  console.log(`~${(perStep / 1024).toFixed(1)} KB per step (sampled, ${steps} steps after ${o.warm})`);
  for (const line of top) console.log(line);
}
