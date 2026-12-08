// Frame cost of the bastion3d siege (≈ 3000 zombies) at every quality step, read from the #perf HUD on the real GPU.
// Usage: npm run gpu-perf [-- --hash '#perf' | '#webgl#perf'] [--zombies 3000 (0: opening view only)] [--secs 6]
//   [--dist <camera m>] [--steps 0,5]   (needs `npm run build`)

import { loadavg } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { launchRealGPU } from './browser.ts';

const { values: o } = parseArgs({
  options: {
    hash: { type: 'string', default: '#perf' },
    zombies: { type: 'string', default: '3000' },
    secs: { type: 'string', default: '6' },
    dist: { type: 'string', default: '0' },
    steps: { type: 'string', default: '' },
  },
});

interface Dbg {
  startGame(seed: number): void;
  placeBuilding(key: string, x: number, z: number, free: boolean): void;
  uSpawn(key: string, x: number, z: number): void;
  zSpawn(kind: number, x: number, z: number, free: boolean): number;
  Z: { n: number; id: number[] };
  G: { bossId: number };
  CAM: { tdist: number; dist: number };
  scale: { pin(level: number): void; quality: { count: number; value: { ratio: number; detail: number } } };
}
type W = { __dbg: Dbg; __ready?: boolean };

/** New game: 60 buildings, 30 soldiers, the boss and zombies up to `n` alive at 30–80 m (as the smoke budget siege). */
function siege(n: number): number {
  const D = (window as unknown as W).__dbg;
  D.startGame(1);
  const keys = ['tower', 'house', 'ballista', 'tower', 'house', 'wall', 'wall', 'wall'];
  for (let i = 0; i < 60; i++) {
    const [a, r] = [i * 2.4, 8 + (i % 6) * 3];
    D.placeBuilding(keys[i % keys.length] ?? 'wall', Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), true);
  }
  for (let i = 0; i < 30; i++) D.uSpawn(i % 2 ? 'ranger' : 'sniper', (i % 6) - 3, 2 + Math.floor(i / 6));
  D.G.bossId = D.Z.id[D.zSpawn(3, 24, 6, true)] ?? -1;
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

const browser = await launchRealGPU();
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const errors: string[] = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(`file://${path.resolve('dist/bastion3d.html')}${o.hash}`);
await page.waitForFunction(() => (window as unknown as W).__ready, null, { timeout: 180_000 });
const adapter = await page.evaluate(async () => {
  const a = await navigator.gpu?.requestAdapter();
  return a ? `${a.info.vendor} ${a.info.architecture} fallback=${a.info.isFallbackAdapter}` : 'none';
});
await page.locator('#b-start').dispatchEvent('click');
const zn = Number(o.zombies) > 0 ? await page.evaluate(siege, Number(o.zombies)) : 0;
if (Number(o.dist) > 0) {
  await page.evaluate((d) => {
    const C = (window as unknown as W).__dbg.CAM;
    C.tdist = C.dist = d;
  }, Number(o.dist));
}
const steps = await page.evaluate(() => (window as unknown as W).__dbg.scale.quality.count);
const load = loadavg().join(' ');
console.log(
  `hash ${o.hash} · adapter ${adapter} · ${zn} zombies · cam ${o.dist} · ${steps} quality steps · load ${load}`,
);
console.log('step | ratio | detail | fps | frame ms | max ms | sim ms | cpu render ms | calls | k tris');
const only = o.steps ? o.steps.split(',').map(Number) : null;
for (let s = 0; s < steps; s++) {
  if (only && !only.includes(s)) continue;
  const q = await page.evaluate((s) => {
    const D = (window as unknown as W).__dbg;
    D.scale.pin(s);
    return D.scale.quality.value;
  }, s);
  await page.waitForTimeout(3000);
  const rows: number[][] = [];
  for (let k = 0; k < Number(o.secs); k++) {
    await page.waitForTimeout(1000);
    rows.push(parseHud((await page.locator('#perf-hud').textContent()) ?? ''));
  }
  const col = (i: number): string => median(rows.map((r) => r[i] ?? 0)).toFixed(1);
  // columns: fps, ms, max, sim, cpu render, calls, k tris, ratio
  const cells = [0, 1, 2, 3, 4, 5, 6].map(col).join(' | ');
  console.log(`${s} | ${q.ratio.toFixed(2)} | ${q.detail} | ${cells}`);
}
console.log(errors.length ? `page errors: ${errors.join(' | ')}` : 'no page errors');
await browser.close();
