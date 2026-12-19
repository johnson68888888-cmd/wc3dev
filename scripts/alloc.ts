// Per-frame JS profile of a game on an unminified build: top allocation sites by bytes per frame (heap sampling), or
// with --cpu top functions by self time per frame (CPU profile).
// Usage: npm run alloc -- <game> [--cpu] [--hash '#webgl'] [--warm 30] [--secs 15] [--setup '<js run in the page>']
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import type { Page } from '@playwright/test';
import { launchSoftGL } from './browser.ts';
import { type CpuProfile, cpuSites, heapSites, type ProfileNode } from './profile-sites.ts';
import { pageUrl } from './serve.ts';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    hash: { type: 'string', default: '#webgl' },
    warm: { type: 'string', default: '30' },
    secs: { type: 'string', default: '15' },
    setup: { type: 'string', default: '' },
    top: { type: 'string', default: '25' },
    cpu: { type: 'boolean', default: false },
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

/** What one profiled run returns: the heap or CPU profile, frames drawn, and V8's deopt log lines written meanwhile. */
interface Profiled {
  p: { head: ProfileNode } | CpuProfile;
  frames: number;
  deopts: string;
}

type Cdp = Awaited<ReturnType<ReturnType<Page['context']>['newCDPSession']>>;
/** Samples for `secs`: the heap (collected objects included: the garbage is what we look for) or the CPU. */
async function sample(cdp: Cdp, secs: number, page: Page): Promise<Profiled['p']> {
  if (o.cpu) {
    await cdp.send('Profiler.enable');
    await cdp.send('Profiler.setSamplingInterval', { interval: 100 });
    await cdp.send('Profiler.start');
    await page.waitForTimeout(secs * 1000);
    return (await cdp.send('Profiler.stop')).profile;
  }
  await cdp.send('HeapProfiler.enable');
  await cdp.send('HeapProfiler.startSampling', {
    samplingInterval: 512,
    includeObjectsCollectedByMinorGC: true,
    includeObjectsCollectedByMajorGC: true,
  });
  await page.waitForTimeout(secs * 1000);
  return (await cdp.send('HeapProfiler.stopSampling')).profile;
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
  await page.goto((await pageUrl(file)) + (o.hash.includes('#perf') ? o.hash : `${o.hash}#perf`));
  await page.locator('#perf-hud[data-calls]').waitFor({ timeout: 180_000 });
  if (o.setup) await page.evaluate(o.setup);
  await page.waitForTimeout(Number(o.warm) * 1000);
  const cdp = await page.context().newCDPSession(page);
  const f0 = await page.evaluate(() => window.__frames ?? 0);
  const from = logSize();
  const p = await sample(cdp, Number(o.secs), page);
  const frames = (await page.evaluate(() => window.__frames ?? 0)) - f0;
  const deopts = readFileSync(log).subarray(from, logSize()).toString();
  await browser.close();
  return { p, frames, deopts };
}

/**
 * Deopts while sampling (eager / soft / lazy), by the start line of the enclosing profiled function. Code that just
 * deoptimized runs in a lower tier that boxes doubles, so its allocations are warm-up churn, not steady state.
 */
function deoptsByStart(log: string, profile: Profiled['p']): Map<number, number> {
  const starts: number[] = [];
  const walk = (n: ProfileNode): void => {
    if (n.callFrame.functionName) starts.push(n.callFrame.lineNumber + 1);
    for (const c of n.children) walk(c);
  };
  if ('head' in profile) walk(profile.head);
  else for (const n of profile.nodes) if (n.callFrame.functionName) starts.push(n.callFrame.lineNumber + 1);
  starts.sort((a, b) => b - a);
  const count = new Map<number, number>();
  for (const m of log.matchAll(/^code-deopt,.*,deopt-\w+,<.*:(\d+):\d+>,/gm)) {
    const start = starts.find((line) => line <= Number(m[1])) ?? 0;
    count.set(start, (count.get(start) ?? 0) + 1);
  }
  return count;
}

const { p, frames, deopts } = await profile(build());
const { self, total } = 'head' in p ? heapSites(p.head, 'allocProbe') : cpuSites(p);
const churn = deoptsByStart(deopts, p);
// CPU sites are in µs: per frame in ms; heap sites in bytes per frame
const [unit, scale] = o.cpu ? [' ms/frame', 1000] : [' B/frame', 1];
if (o.cpu)
  console.log(`${frames} frames, ${(total / frames / 1000).toFixed(2)} ms/frame sampled (idle and GC included)`);
else
  console.log(
    `${frames} frames, ~${(total / frames / 1024).toFixed(1)} KB/frame (sampled; IDLE_EXTERNAL = GPU buffers)`,
  );
const rows = [...self].sort((a, b) => b[1] - a[1]).slice(0, Number(o.top));
for (const [k, v] of rows) {
  const n = churn.get(Number(/:(\d+)/.exec(k)?.[1]));
  const note = n ? `  (deoptimized ${n}x while sampling: warm-up churn, try a longer --warm)` : '';
  console.log(`${(v / frames / scale).toFixed(o.cpu ? 3 : 0).padStart(8)}${unit}  ${k}${note}`);
}
