// npm run check: Biome, tsc (project + each game's sim config), knip and Vitest in parallel; prints only failures.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';

type Step = { name: string; cmd: string; args: string[] };
type Result = { step: Step; code: number; out: string };

const win = process.platform === 'win32';
const bin = (tool: string): string => path.join('node_modules', '.bin', `${tool}${win ? '.cmd' : ''}`);
// a sim config type-checks the game's sim without DOM libs, so the sim provably runs in a Worker
const simSteps: Step[] = readdirSync('games')
  .map((g) => `games/${g}/tsconfig.sim.json`)
  .filter((p) => existsSync(p))
  .map((p) => ({ name: `tsc ${p}`, cmd: bin('tsc'), args: ['-p', p] }));
const STEPS: Step[] = [
  { name: 'biome', cmd: bin('biome'), args: ['check', '--diagnostic-level=warn', '--error-on-warnings', '.'] },
  { name: 'tsc', cmd: bin('tsc'), args: ['-p', '.'] },
  ...simSteps,
  { name: 'knip', cmd: bin('knip'), args: ['--no-progress'] },
  { name: 'vitest', cmd: bin('vitest'), args: ['run', '--reporter=dot'] },
];

function run(step: Step): Promise<Result> {
  const { promise, resolve } = Promise.withResolvers<Result>();
  const chunks: Buffer[] = [];
  const [cmd, args] = win ? ['cmd.exe', ['/d', '/c', step.cmd, ...step.args]] : [step.cmd, step.args];
  const p = spawn(cmd, args, { env: { ...process.env, NO_COLOR: '1' } });
  p.stdout.on('data', (c: Buffer) => chunks.push(c));
  p.stderr.on('data', (c: Buffer) => chunks.push(c));
  p.on('error', (e) => chunks.push(Buffer.from(String(e))));
  p.on('close', (code) => resolve({ step, code: code ?? 1, out: Buffer.concat(chunks).toString() }));
  return promise;
}

const t0 = performance.now();
const results = await Promise.all(STEPS.map(run));
const failed = results.filter((r) => r.code !== 0);
// the dot reporter's progress row says nothing the failure report below it doesn't
const brief = (out: string): string =>
  out
    .split('\n')
    .filter((l) => !/^[·x↓*-]+$/.test(l.trim()))
    .join('\n')
    .trim();
for (const r of failed) console.log(`✗ ${r.step.name} (exit ${r.code})\n${brief(r.out)}\n`);
const tests = /Tests\s+(\d+) passed/.exec(results.at(-1)?.out ?? '')?.[1] ?? '?';
const secs = ((performance.now() - t0) / 1000).toFixed(1);
if (failed.length) {
  console.log(`check failed: ${failed.map((r) => r.step.name).join(', ')} (${secs} s)`);
  process.exit(1);
}
console.log(`check ok: ${STEPS.length} steps, ${tests} tests, ${secs} s`);
