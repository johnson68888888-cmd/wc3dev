// npm run check: Biome, tsc (project + each game's sim config), knip and Vitest in parallel; prints only failures.
// npm run check:quick (`--quick`): the same static steps, but Vitest runs only the tests that import a file changed
// since the merge base with origin/main (the long whole-game runs left to the full check), plus every test that reads
// files rather than importing them (CSS, design docs, models, the repo rules), which --changed never selects.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

type Step = { name: string; cmd: string; args: string[] };
type Result = { step: Step; code: number; out: string; ms: number };

const win = process.platform === 'win32';
const bin = (tool: string): string => path.join('node_modules', '.bin', `${tool}${win ? '.cmd' : ''}`);
// a sim config type-checks the game's sim without DOM libs, so the sim provably runs in a Worker
const simSteps: Step[] = readdirSync('games')
  .map((g) => `games/${g}/tsconfig.sim.json`)
  .filter((p) => existsSync(p))
  .map((p) => ({ name: `tsc ${p}`, cmd: bin('tsc'), args: ['-p', p] }));
const quick = process.argv.includes('--quick');
/** The merge base with origin/main, or HEAD when there is no such ref (uncommitted changes only). */
function base(): string {
  try {
    return execFileSync('git', ['merge-base', 'HEAD', 'origin/main'], { encoding: 'utf8' }).trim();
  } catch {
    return 'HEAD';
  }
}
/** Test files that read files with node:fs, themselves or through a module they import from their own folder or one
 *  next to it: a change to what they read (CSS, Markdown, a model, any repo file) imports nothing. */
const FS = /from 'node:fs/;
const readsFiles = (f: string): boolean => {
  const src = readFileSync(f, 'utf8');
  if (FS.test(src)) return true;
  return [...src.matchAll(/from '(\.{1,2}\/[^']+\.ts)'/g)].some((m) => {
    const dep = path.join(path.dirname(f), m[1]);
    return existsSync(dep) && FS.test(readFileSync(dep, 'utf8'));
  });
};
const readers = (): string[] =>
  [...['packages', 'games'].flatMap((d) => readdirSync(d).map((p) => `${d}/${p}/src`)), 'scripts']
    .filter((dir) => existsSync(dir))
    .flatMap((dir) => readdirSync(dir, { recursive: true, encoding: 'utf8' }).map((f) => path.join(dir, f)))
    .filter((f) => f.endsWith('.test.ts') && readsFiles(f));
/** check:quick leaves out the long project: the whole-game runs are minutes of the full check. */
const QUICK = ['--project', 'vite', '--project', 'native'];
const vitestSteps: Step[] = quick
  ? [
      {
        name: 'vitest (changed)',
        cmd: bin('vitest'),
        args: ['run', '--reporter=dot', ...QUICK, '--changed', base(), '--passWithNoTests'],
      },
      { name: 'vitest (file readers)', cmd: bin('vitest'), args: ['run', '--reporter=dot', ...QUICK, ...readers()] },
    ]
  : [{ name: 'vitest', cmd: bin('vitest'), args: ['run', '--reporter=dot'] }];
const STEPS: Step[] = [
  { name: 'biome', cmd: bin('biome'), args: ['check', '--diagnostic-level=warn', '--error-on-warnings', '.'] },
  { name: 'tsc', cmd: bin('tsc'), args: ['-p', '.'] },
  ...simSteps,
  { name: 'knip', cmd: bin('knip'), args: ['--no-progress'] },
  ...vitestSteps,
];

function run(step: Step): Promise<Result> {
  const { promise, resolve } = Promise.withResolvers<Result>();
  const start = performance.now();
  const chunks: Buffer[] = [];
  const [cmd, args] = win ? ['cmd.exe', ['/d', '/c', step.cmd, ...step.args]] : [step.cmd, step.args];
  const p = spawn(cmd, args, { env: { ...process.env, NO_COLOR: '1' } });
  p.stdout.on('data', (c: Buffer) => chunks.push(c));
  p.stderr.on('data', (c: Buffer) => chunks.push(c));
  p.on('error', (e) => chunks.push(Buffer.from(String(e))));
  p.on('close', (code) =>
    resolve({ step, code: code ?? 1, out: Buffer.concat(chunks).toString(), ms: performance.now() - start }),
  );
  return promise;
}

const t0 = performance.now();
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
const tests = results
  .filter((r) => r.step.name.startsWith('vitest'))
  .reduce((n, r) => n + Number(/Tests\s+(\d+) passed/.exec(r.out)?.[1] ?? 0), 0);
const secs = ((performance.now() - t0) / 1000).toFixed(1);
if (failed.length) {
  console.log(`check failed: ${failed.map((r) => r.step.name).join(', ')} (${secs} s)`);
  process.exit(1);
}
console.log(`check${quick ? ':quick' : ''} ok: ${STEPS.length} steps, ${tests} tests, ${secs} s`);
