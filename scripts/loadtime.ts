// Load time of built pages: a fresh browser per run, ms to __ready and to 3 more frames, pipelines at ready.
// Usage: npm run loadtime -- <page.html>... [--hash '#webgl'] [--runs 3]   (A/B: git show HEAD:dist/x.html > old.html)
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';

const { values: o, positionals: files } = parseArgs({
  allowPositionals: true,
  options: { hash: { type: 'string', default: '#webgl' }, runs: { type: 'string', default: '3' } },
});
if (!files.length) throw new Error("usage: npm run loadtime -- <page.html>... [--hash '#webgl'] [--runs 3]");

/** What one run measures. */
interface Run {
  ready: number;
  frames3: number;
  pipelines: number;
}
/** The page globals read here. */
interface PageGlobals {
  __ready?: boolean;
  __dbg?: { renderer: { info: { frame: number }; _pipelines: { caches: Map<unknown, unknown> } } };
}

// polled every 50 ms, not per frame: per-frame polling waits on the page's own slow frames and skews the numbers
const POLL = { timeout: 300_000, polling: 50 };

async function run(file: string): Promise<Run> {
  const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
  const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
  const t0 = Date.now();
  await page.goto(`file://${path.resolve(file)}${o.hash}`);
  await page.waitForFunction(() => (window as unknown as PageGlobals).__ready, null, POLL);
  const ready = Date.now() - t0;
  const [f0, pipelines] = await page.evaluate(() => {
    const r = (window as unknown as PageGlobals).__dbg?.renderer;
    return [r?.info.frame ?? 0, r?._pipelines.caches.size ?? 0];
  });
  await page.waitForFunction(
    (n) => ((window as unknown as PageGlobals).__dbg?.renderer.info.frame ?? n) >= n,
    f0 + 3,
    POLL,
  );
  const frames3 = Date.now() - t0;
  await browser.close();
  return { ready, frames3, pipelines };
}

const median = (v: number[]): number => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;

for (const file of files) {
  const runs: Run[] = [];
  // interleaving files would be fairer under drift, but one browser per run already keeps runs independent
  for (let i = 0; i < Number(o.runs); i++) runs.push(await run(file));
  const ready = median(runs.map((r) => r.ready));
  const frames3 = median(runs.map((r) => r.frames3));
  const all = runs.map((r) => r.ready).join(' ');
  console.log(`${file}: ready ${ready} ms (${all}), +3 frames ${frames3} ms, pipelines ${runs[0]?.pipelines}`);
}
