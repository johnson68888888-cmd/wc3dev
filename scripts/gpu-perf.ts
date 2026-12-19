// Frame cost of the bastion3d siege (≈ 3000 zombies) at every quality step, read from the #perf HUD on the real GPU.
// Usage: npm run gpu-perf [-- --hash '#perf' | '#webgl#perf'] [--zombies 3000 (0: opening view only)] [--secs 6]
//   [--dist <camera m>] [--steps 0,5] [--off shadow,lights] [--series 30] [--page <build>]
//   [--uncapped] [--slow-cpu 4] [--size 1920x1080,3840x2160]   (needs a build)
// --uncapped: frames do not wait for the display, so frame ms is what a frame costs (CPU + GPU) instead of 16.7.
// --slow-cpu N: the page's CPU runs N x slower, so with --uncapped frame ms shows script cost (draw calls) that a fast
// CPU hides behind the GPU.
// Single runs of the cpu render column differ by up to 1 ms on the same build: compare two builds with `--page`,
// alternating, three runs each.
// --series N: instead of the table, print the frame ms of each second for N s after the siege starts (growth over time;
// a second with another process on the iGPU is marked `shared`).
// --off switches parts off: shadow = moon shadow pass, lights = point lights (flames), buildings / soldiers / boss =
// left out of the siege.
// Page toggles in the hash (`#notrees`, `#msaa0`) exist only in throwaway patches.

import { readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { loadavg } from 'node:os';
import { parseArgs } from 'node:util';
import { expectRealGPU, matchStarted } from '../e2e-utils.ts';
import { launchRealGPU } from './browser.ts';
import { pageUrl } from './serve.ts';
import { type SiegeDbg, siege } from './siege.ts';

const { values: o } = parseArgs({
  options: {
    hash: { type: 'string', default: '#perf' },
    zombies: { type: 'string', default: '3000' },
    secs: { type: 'string', default: '6' },
    dist: { type: 'string', default: '0' },
    steps: { type: 'string', default: '' },
    off: { type: 'string', default: '' },
    series: { type: 'string', default: '0' },
    page: { type: 'string', default: 'dist/bastion3d.html' },
    uncapped: { type: 'boolean', default: false },
    'slow-cpu': { type: 'string', default: '1' },
    size: { type: 'string', default: '1280x800' },
  },
});

interface Dbg extends SiegeDbg {
  G: SiegeDbg['G'] & { map: object };
  scene: {
    traverse(
      f: (o: { isLight?: boolean; isPointLight?: boolean; castShadow: boolean; visible: boolean }) => void,
    ): void;
  };
  CAM: { tdist: number; dist: number };
  scale: { pin(level: number): void; quality: { count: number; value: { ratio: number; detail: number } } };
}
type W = { __dbg: Dbg; __ready?: boolean };

const median = (v: number[]): number => [...v].sort((a, b) => a - b)[Math.floor(v.length / 2)] ?? 0;
/** HUD text: "N fps · X ms (max Y)\nsim a · cpu render b ms\nC calls · Tk tris · ×R". */
function parseHud(t: string): number[] {
  return (t.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
}

const parentOf = (pid: number): number =>
  Number(
    readFileSync(`/proc/${pid}/stat`, 'utf8')
      .replace(/^.*\) \S+ /, '')
      .split(' ')[0],
  );
/** Pids outside `own`'s process tree that hold the render node: they share the iGPU and spoil the frame times. */
function foreignGpuUsers(own: number): number[] {
  if (process.platform !== 'linux') return [];
  const out: number[] = [];
  for (const d of readdirSync('/proc').filter((f) => /^\d+$/.test(f))) {
    try {
      if (!readdirSync(`/proc/${d}/fd`).some((f) => readlinkSync(`/proc/${d}/fd/${f}`) === '/dev/dri/renderD128'))
        continue;
      let p = Number(d);
      while (p > 1 && p !== own) p = parentOf(p);
      if (p !== own) out.push(Number(d));
    } catch {} // process gone or not ours
  }
  return out;
}
const only0 = (steps: string): string => steps.split(',')[0] || '5';
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));
const ownPid = process.pid;
const sizes = o.size.split(',').map((size) => {
  if (!/^[1-9]\d*x[1-9]\d*$/.test(size)) throw Error(`Expected WIDTHxHEIGHT, got "${size}"`);
  const [width, height] = size.split('x').map(Number);
  return { width, height };
});
const zombies = Number(o.zombies);
if (!Number.isSafeInteger(zombies) || zombies < 0) throw Error('Expected a non-negative integer for --zombies');
if (Number(o.series) > 0) while (foreignGpuUsers(ownPid).length) await sleep(2000);
const browser = await launchRealGPU(o.uncapped ? { args: ['--disable-frame-rate-limit', '--disable-gpu-vsync'] } : {});
const page = await browser.newPage({ viewport: sizes[0] });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
try {
  await page.goto((await pageUrl(o.page)) + o.hash);
  await page.waitForFunction(() => (window as unknown as W).__ready, null, { timeout: 180_000 });
  const adapter = o.hash.includes('webgl') ? 'WebGL' : await expectRealGPU(page);
  await page.locator('#b-start').dispatchEvent('click');
  await matchStarted(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(o['slow-cpu']) });
  for (const [i, size] of sizes.entries()) {
    if (i) {
      await page.setViewportSize(size);
      if (!zombies)
        await page.evaluate(() => {
          const d = (window as unknown as W).__dbg;
          return d.startGame(1, d.G.map);
        });
    }
    const zn = zombies ? await page.evaluate(siege, [zombies, o.off.split(',')] as [number, string[]]) : 0;
    if (zn < zombies) throw Error(`Requested ${zombies} zombies but only ${zn} fit in this build`);
    if (Number(o.dist) > 0) {
      await page.evaluate((d) => {
        const C = (window as unknown as W).__dbg.CAM;
        C.tdist = C.dist = d;
      }, Number(o.dist));
    }
    await page.evaluate((off) => {
      (window as unknown as W).__dbg.scene.traverse((l) => {
        if (off.includes('shadow') && l.isLight) l.castShadow = false;
        if (off.includes('lights') && l.isPointLight) l.visible = false;
      });
    }, o.off.split(','));
    await waitForMatchSamples();
    const steps = await page.evaluate(() => (window as unknown as W).__dbg.scale.quality.count);
    const load = loadavg().join(' ');
    console.log(
      `${size.width}x${size.height} · hash ${o.hash} · off ${o.off || '-'} · adapter ${adapter}` +
        ` · ${zn} zombies · cam ${o.dist}` +
        ` · ${steps} quality steps · load ${load}`,
    );
    console.log('step | ratio | detail | fps | frame ms | best ms | max ms | sim ms | cpu render ms | calls | k tris');
    if (Number(o.series) > 0) {
      const s = Number(only0(o.steps));
      await page.evaluate((s) => (window as unknown as W).__dbg.scale.pin(s), s);
      const t0 = Date.now();
      for (let k = 0; k < Number(o.series); k++) {
        await page.waitForTimeout(1000);
        const ms = parseHud((await page.locator('#perf-hud').textContent()) ?? '')[1] ?? 0;
        const shared = foreignGpuUsers(ownPid).length ? ' shared' : '';
        console.log(`t=${((Date.now() - t0) / 1000).toFixed(0)}s step ${s} ${ms.toFixed(1)} ms${shared}`);
      }
      continue;
    }
    const only = o.steps ? o.steps.split(',').map(Number) : null;
    for (let s = 0; s < steps; s++) {
      if (only && !only.includes(s)) continue;
      await measureStep(s);
    }
  }
  if (errors.length) throw Error(`page errors: ${errors.join(' | ')}`);
  console.log('no page errors');
} finally {
  await browser.close();
}

async function waitForMatchSamples(): Promise<void> {
  // A stale launcher sample can survive map setup and pipeline warmup for several seconds.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const hud = document.querySelector('#perf-hud');
        if (!hud) {
          reject(Error('Missing perf HUD'));
          return;
        }
        let samples = 0;
        const watcher = new MutationObserver(() => {
          if (!Number(hud.getAttribute('data-calls')) || ++samples < 3) return;
          watcher.disconnect();
          clearTimeout(timeout);
          resolve();
        });
        const timeout = setTimeout(() => {
          watcher.disconnect();
          reject(Error('No match samples'));
        }, 120000);
        watcher.observe(hud, { childList: true });
      }),
  );
}

async function measureStep(s: number): Promise<void> {
  const q = await page.evaluate((s) => {
    const D = (window as unknown as W).__dbg;
    D.scale.pin(s);
    return D.scale.quality.value;
  }, s);
  let rows: number[][] = [];
  let shared = 0;
  // another process on the iGPU (a card's e2e run) makes the reading void: wait for it to leave, measure again
  for (let try_ = 0; try_ < 20; try_++) {
    while (foreignGpuUsers(ownPid).length) await sleep(2000);
    await page.waitForTimeout(3000);
    rows = [];
    for (let k = 0; k < Number(o.secs); k++) {
      await page.waitForTimeout(1000);
      rows.push(parseHud((await page.locator('#perf-hud').textContent()) ?? ''));
      if (foreignGpuUsers(ownPid).length) shared++;
    }
    if (!shared) break;
    console.log(`step ${s}: iGPU shared during ${shared} s, measuring again`);
    shared = 0;
  }
  const col = (i: number): string => median(rows.map((r) => r[i] ?? 0)).toFixed(1);
  // HUD columns: fps, ms, max, sim, cpu render, calls, k tris, ratio; fps is derived from the median ms
  const ms = median(rows.map((r) => r[1] ?? 0));
  const best = Math.min(...rows.map((r) => r[1] ?? 0));
  const cells = [2, 3, 4, 5, 6].map(col).join(' | ');
  console.log(
    `${s} | ${q.ratio.toFixed(2)} | ${q.detail} | ${(1000 / ms).toFixed(1)} | ${ms.toFixed(1)}` +
      ` | ${best.toFixed(1)} | ${cells}`,
  );
}
