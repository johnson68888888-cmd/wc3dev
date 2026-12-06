// Per-frame JS allocation profile of a game: unminified build, Chromium heap sampling, top sites by bytes per frame.
// Usage: npm run alloc -- <game> [--hash '#webgl'] [--warm 30] [--secs 15] [--setup '<js run in the page>']
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { launchSoftGL } from './browser.ts';
import { heapSites, type ProfileNode } from './heap-sites.ts';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    hash: { type: 'string', default: '#webgl' },
    warm: { type: 'string', default: '30' },
    secs: { type: 'string', default: '15' },
    setup: { type: 'string', default: '' },
    top: { type: 'string', default: '25' },
  },
});
const game = positionals[0];

declare global {
  interface Window {
    __frames?: number;
  }
}
if (!game) throw new Error('usage: npm run alloc -- <game> [--hash] [--warm s] [--secs s] [--setup js]');

/** Unminified single-file build, so the profile shows real function names. */
function build(): string {
  const out = mkdtempSync(path.join(tmpdir(), 'alloc-'));
  const args = ['vite', 'build', `games/${game}`, '--minify', 'false', '--outDir', out, '--emptyOutDir'];
  execFileSync('npx', [...args, '--logLevel', 'warn'], { stdio: 'inherit' });
  return path.join(out, `${game}.html`);
}

/** What one profiled run returns: the heap profile, frames drawn, and V8's deopt log lines written meanwhile. */
interface Profiled {
  p: { head: ProfileNode };
  frames: number;
  deopts: string;
}

async function profile(file: string): Promise<Profiled> {
  const log = path.join(path.dirname(file), 'v8.log');
  const logSize = (): number => (existsSync(log) ? statSync(log).size : 0);
  const browser = await launchSoftGL({ args: [`--js-flags=--log-deopt --logfile=${log} --no-logfile-per-isolate`] });
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  // frame counter; its own allocations are dropped from the report (allocProbe)
  await page.addInitScript(() => {
    const allocProbe = (): void => {
      window.__frames = (window.__frames ?? 0) + 1;
      requestAnimationFrame(allocProbe);
    };
    requestAnimationFrame(allocProbe);
  });
  await page.goto(`file://${file}${o.hash.includes('#perf') ? o.hash : `${o.hash}#perf`}`);
  await page.locator('#perf-hud[data-calls]').waitFor({ timeout: 180_000 });
  if (o.setup) await page.evaluate(o.setup);
  await page.waitForTimeout(Number(o.warm) * 1000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('HeapProfiler.enable');
  const f0 = await page.evaluate(() => window.__frames ?? 0);
  const from = logSize();
  // include collected objects: without them the profile shows only what is still alive at the end, not the garbage
  await cdp.send('HeapProfiler.startSampling', {
    samplingInterval: 512,
    includeObjectsCollectedByMinorGC: true,
    includeObjectsCollectedByMajorGC: true,
  });
  await page.waitForTimeout(Number(o.secs) * 1000);
  const { profile: p } = await cdp.send('HeapProfiler.stopSampling');
  const frames = (await page.evaluate(() => window.__frames ?? 0)) - f0;
  const deopts = readFileSync(log).subarray(from, logSize()).toString();
  await browser.close();
  return { p, frames, deopts };
}

/**
 * Deopts while sampling (eager / soft / lazy), by the start line of the enclosing profiled function. Code that just
 * deoptimized runs in a lower tier that boxes doubles, so its allocations are warm-up churn, not steady state.
 */
function deoptsByStart(log: string, profile: { head: ProfileNode }): Map<number, number> {
  const starts: number[] = [];
  const walk = (n: ProfileNode): void => {
    if (n.callFrame.functionName) starts.push(n.callFrame.lineNumber + 1);
    for (const c of n.children) walk(c);
  };
  walk(profile.head);
  starts.sort((a, b) => b - a);
  const count = new Map<number, number>();
  for (const m of log.matchAll(/^code-deopt,.*,deopt-\w+,<.*:(\d+):\d+>,/gm)) {
    const start = starts.find((line) => line <= Number(m[1])) ?? 0;
    count.set(start, (count.get(start) ?? 0) + 1);
  }
  return count;
}

const { p, frames, deopts } = await profile(build());
const { self, total } = heapSites(p.head, 'allocProbe');
const churn = deoptsByStart(deopts, p);
console.log(`${frames} frames, ~${(total / frames / 1024).toFixed(1)} KB/frame (sampled; IDLE_EXTERNAL = GPU buffers)`);
const rows = [...self].sort((a, b) => b[1] - a[1]).slice(0, Number(o.top));
for (const [k, v] of rows) {
  const n = churn.get(Number(/:(\d+) <-/.exec(k)?.[1]));
  const note = n ? `  (deoptimized ${n}x while sampling: warm-up churn, try a longer --warm)` : '';
  console.log(`${(v / frames).toFixed(0).padStart(8)} B/frame  ${k}${note}`);
}
