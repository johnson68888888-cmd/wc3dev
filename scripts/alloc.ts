// Per-frame JS allocation profile of a game: unminified build, Chromium heap sampling, top sites by bytes per frame.
// Usage: npm run alloc -- <game> [--hash '#webgl'] [--warm 30] [--secs 15] [--setup '<js run in the page>']
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { chromium } from '@playwright/test';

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

/** The parts of a CDP sampling heap profile node read here. */
interface ProfileNode {
  callFrame: { functionName: string; lineNumber: number };
  selfSize: number;
  children: ProfileNode[];
}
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

/** Self bytes per "function:line <- caller" over the sampled profile. */
function sites(profile: { head: ProfileNode }): { self: Map<string, number>; total: number } {
  const self = new Map<string, number>();
  let total = 0;
  const walk = (n: ProfileNode, caller: string): void => {
    const k = `${n.callFrame.functionName || '(anon)'}:${n.callFrame.lineNumber + 1}`;
    if (n.callFrame.functionName === 'allocProbe') return;
    if (n.selfSize) {
      const key = `${k} <- ${caller}`;
      self.set(key, (self.get(key) ?? 0) + n.selfSize);
      total += n.selfSize;
    }
    for (const c of n.children) walk(c, k);
  };
  walk(profile.head, '');
  return { self, total };
}

async function profile(file: string): Promise<{ p: { head: ProfileNode }; frames: number }> {
  const browser = await chromium.launch({
    executablePath: process.env.PW_CHROMIUM,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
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
  // include collected objects: without them the profile shows only what is still alive at the end, not the garbage
  await cdp.send('HeapProfiler.startSampling', {
    samplingInterval: 512,
    includeObjectsCollectedByMinorGC: true,
    includeObjectsCollectedByMajorGC: true,
  });
  await page.waitForTimeout(Number(o.secs) * 1000);
  const { profile: p } = await cdp.send('HeapProfiler.stopSampling');
  const frames = (await page.evaluate(() => window.__frames ?? 0)) - f0;
  await browser.close();
  return { p, frames };
}

const { p, frames } = await profile(build());
const { self, total } = sites(p);
console.log(`${frames} frames, ~${(total / frames / 1024).toFixed(1)} KB/frame (sampled; IDLE_EXTERNAL = GPU buffers)`);
const rows = [...self].sort((a, b) => b[1] - a[1]).slice(0, Number(o.top));
for (const [k, v] of rows) console.log(`${(v / frames).toFixed(0).padStart(8)} B/frame  ${k}`);
