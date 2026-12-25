// Load check of a built bastion3d page on the real GPU: seconds from clicking start to a drawn match, for the first
// start (empty shader cache), later starts and a start after a rest at the menu, and what makes loads slow whatever
// the machine: shaders compiled one by one, shader code, pipelines compiled in play. Exit code 1 over a limit.
// Usage: npm run loadtime [-- <page.html>...] [--runs 3]   (needs a build; two builds: name both pages, they run in
// turn)
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';
import { matchStarted } from '../e2e-utils.ts';
import { realGPU } from './browser.ts';
import { pageUrl } from './serve.ts';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: { runs: { type: 'string', default: '3' } },
});
const files = positionals.length ? positionals : ['dist/bastion3d.html'];

/** ms at the launcher before the click of the rested start: the background preparation must be done by then. */
const REST_MS = 8000;
/** ms of play watched for pipelines the load missed. */
const PLAY_MS = 3000;

/** What one start measures; `LIMIT` holds the highest allowed median of each. */
interface Start {
  /** s from opening the page until the launcher takes clicks */
  open: number;
  /** s from the click until the match is on the screen */
  load: number;
  /** pipelines compiled one by one (the GPU waits for each) instead of through `compileAhead` */
  single: number;
  /** shader modules handed to the browser; the same code counts once */
  shaders: number;
  /** node graphs turned into code, 3-15 ms of the page each: materials of one kind share theirs (`shareGraph`) */
  graphs: number;
  /** KB of WGSL handed to the compiler: a helper that repeats a heavy call grows it */
  wgsl: number;
  /** pipelines compiled in play: each one is a stutter */
  late: number;
  /** longest frame at the launcher, ms */
  menu: number;
}
type Case = 'first' | 'later' | 'rested';
/** Seconds are for the user's PC (RX 9070 XT), about a third above the last result; the rest holds on any machine. */
const LIMIT: Record<Case, Start> = {
  first: { open: 1, load: 6.2, single: 15, shaders: 200, graphs: 170, wgsl: 1750, late: 0, menu: 250 },
  later: { open: 1, load: 3.6, single: 15, shaders: 200, graphs: 170, wgsl: 1750, late: 0, menu: 250 },
  rested: { open: 1, load: 0.5, single: 15, shaders: 200, graphs: 170, wgsl: 1750, late: 0, menu: 250 },
};

interface Counts {
  single: number;
  async: number;
  shaders: number;
  wgsl: number;
  menu: number;
}
type W = Window & {
  __counts: Counts;
  __ready?: boolean;
  __dbg: { renderer: { backend: { device: GPUDevice }; _nodes: { nodeBuilderCache: Map<number, unknown> } } };
};

/** Runs in the page before its scripts: counts what the page asks of the GPU and times the launcher's frames. */
function watch(): void {
  const n: Counts = { single: 0, async: 0, shaders: 0, wgsl: 0, menu: 0 };
  (window as unknown as W).__counts = n;
  const gpu = GPUDevice.prototype;
  const { createRenderPipeline, createRenderPipelineAsync, createShaderModule } = gpu;
  gpu.createRenderPipeline = function (d) {
    n.single++;
    return createRenderPipeline.call(this, d);
  };
  gpu.createRenderPipelineAsync = function (d) {
    n.async++;
    return createRenderPipelineAsync.call(this, d);
  };
  gpu.createShaderModule = function (d) {
    n.shaders++;
    n.wgsl += d.code.length / 1024;
    return createShaderModule.call(this, d);
  };
  let last = 0;
  const frame = (t: number): void => {
    if (last) n.menu = Math.max(n.menu, t - last);
    last = t;
    requestAnimationFrame(frame);
  };
  addEventListener('load', () => requestAnimationFrame(frame));
}

async function start(url: string, profile: string, rest: number): Promise<Start> {
  const context = await chromium.launchPersistentContext(profile, {
    ...realGPU,
    // Playwright's default of no sandbox lets the driver use its own shader cache, which no player's browser does
    chromiumSandbox: true,
    viewport: { width: 1600, height: 900 },
  });
  const page = context.pages()[0] ?? (await context.newPage());
  await page.addInitScript(watch);
  await page.goto(url);
  await page.waitForFunction(() => (window as unknown as W).__ready);
  const opened = await page.evaluate(() => performance.now());
  await page.waitForTimeout(rest);
  const [t0, menu] = await page.evaluate(() => {
    document.querySelector<HTMLElement>('#b-start')?.click();
    return [performance.now(), (window as unknown as W).__counts.menu] as const;
  });
  await matchStarted(page);
  const [t1, loaded] = await page.evaluate(async () => {
    const w = window as unknown as W;
    // a picture frozen behind shaders still compiling is not a started match
    await w.__dbg.renderer.backend.device.queue.onSubmittedWorkDone();
    const graphs = w.__dbg.renderer._nodes.nodeBuilderCache.size;
    return [performance.now(), { ...w.__counts, graphs }] as const;
  });
  await page.waitForTimeout(PLAY_MS);
  const end = await page.evaluate(() => (window as unknown as W).__counts);
  await context.close();
  return {
    open: opened / 1000,
    load: (t1 - t0) / 1000,
    single: loaded.single,
    shaders: loaded.shaders,
    graphs: loaded.graphs,
    wgsl: loaded.wgsl,
    late: end.single + end.async - loaded.single - loaded.async,
    menu,
  };
}

const median = (v: number[]): number => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;

const builds: { file: string; url: string; runs: Record<Case, Start[]> }[] = [];
for (const file of files) {
  builds.push({ file, url: await pageUrl(file), runs: { first: [], later: [], rested: [] } });
}
// in turn: the machine's speed drifts over minutes
for (let i = 0; i < Number(o.runs); i++) {
  for (const { url, runs } of builds) {
    const profile = mkdtempSync(path.join(tmpdir(), 'loadtime-'));
    runs.first.push(await start(url, profile, 0));
    runs.later.push(await start(url, profile, 0));
    runs.rested.push(await start(url, profile, REST_MS));
    rmSync(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
  }
}

let over = 0;
for (const { file, runs } of builds) {
  console.log(file);
  for (const name of Object.keys(runs) as Case[]) {
    const cells = (Object.keys(LIMIT[name]) as (keyof Start)[]).map((k) => {
      const v = median(runs[name].map((r) => r[k]));
      const bad = v > LIMIT[name][k];
      if (bad) over++;
      return `${k} ${v.toFixed(k === 'open' || k === 'load' ? 2 : 0)}${bad ? ` OVER ${LIMIT[name][k]}` : ''}`;
    });
    console.log(`  ${name.padEnd(6)}  ${cells.join(' · ')}`);
  }
}
console.log(over ? `${over} over the limit (LIMIT in scripts/loadtime.ts)` : 'within the limits');
process.exitCode = over ? 1 : 0;
