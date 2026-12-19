// Frame cost of the bastion3d siege (≈ 3000 zombies) at every quality step, read from the #perf HUD on the real GPU.
// Usage: npm run gpu-perf [-- --hash '#perf' | '#webgl#perf'] [--zombies 3000 (0: opening view only)] [--secs 6]
//   [--dist <camera m>] [--steps 0,5] [--off shadow,lights] [--series 30] [--page <build>]   (needs a build)
// Single runs of the cpu render column differ by up to 1 ms on the same build: compare two builds with `--page`,
// alternating, three runs each.
// --series N: instead of the table, print the frame ms of each second for N s after the siege starts (growth over time;
// a second with another process on the iGPU is marked `shared`).
// --off switches parts off: shadow = moon shadow pass, lights = point lights (flames), buildings / soldiers / boss =
// left out of the siege.
// Page toggles in the hash (`#notrees`, `#msaa0`) exist only in throwaway patches.

import { readdirSync, readFileSync, readlinkSync } from 'node:fs';
import { loadavg } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { matchStarted } from '../e2e-utils.ts';
import { launchRealGPU } from './browser.ts';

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
  },
});

interface Dbg {
  startGame(seed: number): void;
  placeBuilding(key: string, x: number, z: number, free: boolean): void;
  uSpawn(key: string, x: number, z: number): void;
  zSpawn(kind: number, x: number, z: number, free: boolean): number;
  Z: { n: number; id: number[] };
  G: { bossId: number };
  scene: {
    traverse(
      f: (o: { isLight?: boolean; isPointLight?: boolean; castShadow: boolean; visible: boolean }) => void,
    ): void;
  };
  CAM: { tdist: number; dist: number };
  scale: { pin(level: number): void; quality: { count: number; value: { ratio: number; detail: number } } };
}
type W = { __dbg: Dbg; __ready?: boolean };

/** New game: 60 buildings, 30 soldiers, the boss and zombies up to `n` alive at 30–80 m (as the budget siege). */
function siege([n, off]: [number, string[]]): number {
  const D = (window as unknown as W).__dbg;
  D.startGame(1);
  const keys = ['tower', 'house', 'ballista', 'tower', 'house', 'wall', 'wall', 'wall'];
  for (let i = 0; i < 60 && !off.includes('buildings'); i++) {
    const [a, r] = [i * 2.4, 8 + (i % 6) * 3];
    D.placeBuilding(keys[i % keys.length] ?? 'wall', Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), true);
  }
  for (let i = 0; i < 30 && !off.includes('soldiers'); i++)
    D.uSpawn(i % 2 ? 'ranger' : 'sniper', (i % 6) - 3, 2 + Math.floor(i / 6));
  if (!off.includes('boss')) D.G.bossId = D.Z.id[D.zSpawn(3, 24, 6, true)] ?? -1;
  for (let i = 0; D.Z.n < n && i < 2 * n; i++) {
    const r = 30 + ((i * 0.618) % 1) * 50;
    D.zSpawn(i % 7 ? 0 : 1 + (i % 2), Math.cos(i * 2.4) * r, Math.sin(i * 2.4) * r, true);
  }
  return D.Z.n;
}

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
if (Number(o.series) > 0) while (foreignGpuUsers(ownPid).length) await sleep(2000);
const browser = await launchRealGPU();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`file://${path.resolve(o.page)}${o.hash}`);
await page.waitForFunction(() => (window as unknown as W).__ready, null, { timeout: 180_000 });
const adapter = await page.evaluate(async () => {
  const a = await navigator.gpu?.requestAdapter();
  return a ? `${a.info.vendor} ${a.info.architecture} fallback=${a.info.isFallbackAdapter}` : 'none';
});
await page.locator('#b-start').dispatchEvent('click');
await matchStarted(page);
const zn =
  Number(o.zombies) > 0 ? await page.evaluate(siege, [Number(o.zombies), o.off.split(',')] as [number, string[]]) : 0;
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
const steps = await page.evaluate(() => (window as unknown as W).__dbg.scale.quality.count);
const load = loadavg().join(' ');
console.log(
  `hash ${o.hash} · off ${o.off || '-'} · adapter ${adapter} · ${zn} zombies · cam ${o.dist}` +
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
  await browser.close();
  process.exit(0);
}
const only = o.steps ? o.steps.split(',').map(Number) : null;
for (let s = 0; s < steps; s++) {
  if (only && !only.includes(s)) continue;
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
console.log(errors.length ? `page errors: ${errors.join(' | ')}` : 'no page errors');
await browser.close();
