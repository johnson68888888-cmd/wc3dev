// npm run check: native rules, Biome, tsc, knip and Vitest in parallel. Prints only failures.
// Test files that passed before and import nothing changed since are left out (scripts/test-cache.ts); `--all` and CI
// run every one. `--no-art` leaves out the tests of the art originals, which CI gives a machine that downloads them.
// npm run check:quick (`--quick`): the same, without the long whole-game runs.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { cache, linked } from './check-cache.ts';
import { planTests } from './test-cache.ts';

const t0 = performance.now();
type Step = { name: string; cmd: string; args: string[] };
type Result = { step: Step; code: number; out: string; ms: number };

const win = process.platform === 'win32';
const bin = (tool: string): string => path.join('node_modules', '.bin', `${tool}${win ? '.cmd' : ''}`);
const quick = process.argv.includes('--quick');
const ci = process.env.CI !== undefined;
const all = process.argv.includes('--all') || ci;

function types(project: string): Step {
  const args = ['-p', project];
  const id = project === '.' ? 'main' : `sim-${project.split('/')[1]}`;
  if (!all) args.push('--incremental', '--tsBuildInfoFile', path.join(cache, `${id}.tsbuildinfo`));
  return { name: project === '.' ? 'tsc' : `tsc ${project}`, cmd: bin('tsc'), args };
}
// a sim config type-checks the game's sim without DOM libs, so the sim provably runs in a Worker
const simSteps: Step[] = readdirSync('games')
  .map((g) => `games/${g}/tsconfig.sim.json`)
  .filter((p) => existsSync(p))
  .map(types);
const plan = ci ? undefined : planTests(all);
const unchanged = plan?.unchanged ?? [];
const tmp = mkdtempSync(path.join(tmpdir(), 'wc3dev-check-'));
const SKIP_LIST = path.join(tmp, 'skip.json');
const REPORT = path.join(tmp, 'report.json');
const absent = process.argv.includes('--no-art') ? ['scripts/art.test.ts', 'scripts/torn.test.ts'] : [];
writeFileSync(SKIP_LIST, JSON.stringify([...unchanged, ...absent]));
const vitest: Step = {
  name: 'vitest',
  cmd: bin('vitest'),
  args: ['run', '--reporter=dot', '--reporter=json', `--outputFile.json=${REPORT}`, '--passWithNoTests'],
};
if (quick) vitest.args.push('--project', '!long');
if (linked) vitest.args.push('--configLoader=native', '--no-cache', `--fsModuleCachePath=${cache}/vitest`);
const knip = ['--no-progress'];
if (!all) knip.push('--cache');
if (linked) knip.push('--cache-location', path.resolve(cache, 'knip'));
const STEPS: Step[] = [
  { name: 'native', cmd: 'node', args: ['scripts/native/check.ts'] },
  { name: 'biome', cmd: bin('biome'), args: ['check', '--diagnostic-level=warn', '--error-on-warnings', '.'] },
  types('.'),
  ...simSteps,
  { name: 'knip', cmd: bin('knip'), args: knip },
  vitest,
];

function run(step: Step): Promise<Result> {
  const { promise, resolve } = Promise.withResolvers<Result>();
  const start = performance.now();
  const chunks: Buffer[] = [];
  const [cmd, args] = win ? ['cmd.exe', ['/d', '/c', step.cmd, ...step.args]] : [step.cmd, step.args];
  const env: NodeJS.ProcessEnv = { ...process.env, NO_COLOR: '1', VITEST_SKIP_LIST: SKIP_LIST };
  // Knip loads TypeScript configs via jiti, whose cache ignores --cache-location.
  if (linked) env.JITI_FS_CACHE = 'false';
  // Reuse compiled modules across local forks. A one-off CI run only pays the cost of filling the cache.
  if (!ci && step === vitest && Number.parseInt(process.versions.node, 10) >= 26)
    env.NODE_COMPILE_CACHE ??= path.resolve(cache, 'compile');
  const p = spawn(cmd, args, { env });
  p.stdout.on('data', (c: Buffer) => chunks.push(c));
  p.stderr.on('data', (c: Buffer) => chunks.push(c));
  p.on('error', (e) => chunks.push(Buffer.from(String(e))));
  p.on('close', (code) =>
    resolve({ step, code: code ?? 1, out: Buffer.concat(chunks).toString(), ms: performance.now() - start }),
  );
  return promise;
}

const results = await Promise.all(STEPS.map(run));
if (process.argv.includes('--timings'))
  for (const r of results.toSorted((a, b) => b.ms - a.ms)) console.log(`${(r.ms / 1000).toFixed(1)} s  ${r.step.name}`);
const failed = results.filter((r) => r.code !== 0);
// the dot reporter's progress row says nothing the failure report below it doesn't
const brief = (out: string): string =>
  out
    .split('\n')
    .filter((l) => !/^[·x↓*-]+$/.test(l.trim()))
    .join('\n')
    .trim();
for (const r of failed) console.log(`✗ ${r.step.name} (exit ${r.code})\n${brief(r.out)}\n`);
interface Report {
  numPassedTests: number;
  testResults: { name: string; status: string }[];
}
/** Remembers the test files that passed; how many tests and files ran. */
function finishTests(): string {
  if (!existsSync(REPORT)) return 'no tests';
  const report: Report = JSON.parse(readFileSync(REPORT, 'utf8'));
  const files = report.testResults;
  plan?.record(files.filter((r) => r.status === 'passed').map((r) => path.relative('.', r.name).replaceAll('\\', '/')));
  const skipped = unchanged.length ? ` (${unchanged.length} unchanged files passed before)` : '';
  return `${report.numPassedTests} tests in ${files.length} files${skipped}`;
}
const tests = finishTests();
rmSync(tmp, { recursive: true });
const secs = ((performance.now() - t0) / 1000).toFixed(1);
if (failed.length) {
  console.log(`check failed: ${failed.map((r) => r.step.name).join(', ')} (${secs} s)`);
  process.exit(1);
}
console.log(`check${quick ? ':quick' : ''} ok: ${STEPS.length} steps, ${tests}, ${secs} s`);
