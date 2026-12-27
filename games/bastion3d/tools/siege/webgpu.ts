// Real WebGPU, production build. Profile a running match with the full army selected and health bars on.
import { dirname, join } from 'node:path';
import type { Page } from '@playwright/test';
import { expectRealGPU, matchStarted, openGame, watchErrors } from '../../../../e2e-utils.ts';
import { launchRealGPU } from '../../../../scripts/browser.ts';
import { DEFAULT_RULES } from '../../src/data/rules.ts';
import type { LateSiege } from '../../src/dev/late-siege-fixture.ts';
import type { Save } from '../../src/save/save.ts';
import { SIM_HZ } from '../../src/sim/sim.ts';
import { countArmy, hideSoldiers } from './army-screen.ts';
import { auditCulling } from './audit.ts';
import type { prepareSiege } from './battle.ts';
import { startProfile, type Timer } from './frame-profile.ts';
import { checkOrders } from './handoff.ts';
import { settings as opt } from './options.ts';
import { countBattle } from './screen.ts';
import { describe, durations } from './timings.ts';

type Fixture = ReturnType<typeof prepareSiege>;

function countSources() {
  const original = AudioBufferSourceNode.prototype.start;
  let count = 0;
  Object.defineProperty(window, 'playedSources', { get: () => count });
  AudioBufferSourceNode.prototype.start = function (...args) {
    original.apply(this, args);
    count++;
  };
}
async function enableSound(page: Page) {
  const toggle = page.getByRole('button', { name: /^(声音|Sound)$/i });
  if ((await toggle.getAttribute('aria-pressed')) !== 'true') await toggle.click();
  await page.getByRole('button', { name: /^(声音|Sound)$/i, pressed: true }).waitFor();
}
async function capture(page: Page, path: string) {
  const sources = () => page.evaluate(() => Reflect.get(window, 'playedSources') as number);
  const before = opt.sound ? await sources() : 0;
  const data = await sample(page, path);
  const started = opt.sound ? (await sources()) - before : 0;
  if (opt.sound && !started) throw Error('No audio started during the battle');
  if (opt.sound) console.log('  Audio sources started', started);
  return { data, started };
}

async function stage(page: Page, start: Fixture): Promise<string> {
  await page.addInitScript(() =>
    localStorage.setItem('bastion3d.prefs', JSON.stringify({ hpBars: 'always', camMax: 180 })),
  );
  if (opt.sound) await page.addInitScript(countSources);
  await openGame(page, 'bastion3d', '#perf');
  const adapter = await expectRealGPU(page);
  await page.locator('#b-start').dispatchEvent('click');
  await matchStarted(page);
  const data = Buffer.from(start.bytes).toString('base64');
  await page.evaluate(
    async ({ map, rules, payload, level, distance, seconds, thread, cull }) => {
      const d = window.__dbg;
      await d.startGame(1.5, map, rules);
      d.setSpeed(0);
      const save = d.unpackBinary<Save>(Uint8Array.fromBase64(payload));
      if (!save) throw Error('Missing snapshot');
      d.loadGame(save, { owned: true });
      d.battle.configure(thread);
      d.culling.configure(cull);
      d.setSpeed(0);
      // The simulation suppresses future waves. Keep the visible countdown within the test horizon.
      d.G.nextWave = d.G.time + Math.max(600, seconds + 10);
      d.scale.pin(level);
      d.camFocus(d.G.campX, d.G.campZ + (distance >= 178 ? 19 : 0));
      d.CAM.yaw = d.CAM.tyaw = 0;
      d.CAM.tdist = d.CAM.dist = distance;
      d.sel.bs.clear();
      d.sel.units.clear();
      for (const s of d.SOL) if (s.alive) d.sel.units.add(s);
      await d.allTextures();
    },
    {
      map: start.map,
      rules: { ...DEFAULT_RULES, horde: 'off' } as typeof DEFAULT_RULES,
      payload: data,
      level: opt.level,
      distance: opt.distance,
      seconds: opt.seconds * opt.speed,
      thread: opt.thread,
      cull: opt.cull,
    },
  );
  if (opt.sound) await enableSound(page);
  // Offscreen pipelines and the cold models load while the game clock is frozen.
  await page.waitForTimeout(8500);
  return adapter;
}

function beginMonitor() {
  const d = window.__dbg;
  const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()));
  const hud = document.querySelector<HTMLElement>('#perf-hud');
  const state = () => ({
    step: d.G.step,
    speed: d.SESSION.speed,
    army: d.sel.units.size,
    queue: d.battle.info().queue,
    active: d.ZS.active,
    kills: d.G.kills,
    buildings: d.BLD.filter((b) => b.alive).length,
    draws: Number(hud?.dataset.calls),
    triangles: Number(hud?.dataset.tris),
    quality: d.scale.quality.value,
    hud: hud?.textContent,
    thread: d.battle.info(),
    culling: d.culling.info(),
  });
  const frames: number[] = [];
  const timeline = [state()];
  const stalls: object[] = [];
  const ob = new PerformanceObserver((rows) => {
    for (const row of rows.getEntries()) stalls.push(row.toJSON());
  });
  ob.observe({ type: 'long-animation-frame' });
  return { state, ob, timeline, stalls, frames, frame };
}

interface Capture {
  seconds: number;
  speed: number;
  hzTarget: number;
  monitor: ReturnType<typeof beginMonitor>;
  timer?: Timer;
}
async function collect({ seconds, speed, hzTarget, monitor, timer }: Capture) {
  const d = window.__dbg;
  const { state, ob, timeline, stalls, frames, frame } = monitor;
  d.setSpeed(speed);
  const openingFrames: number[] = [];
  let stamp = performance.now();
  const ready = stamp + 1650;
  do {
    await frame();
    const now = performance.now();
    openingFrames.push(now - stamp);
    stamp = now;
  } while (stamp < ready);
  timer?.start();
  const begin = performance.now();
  const step = d.G.step;
  const startTime = d.battle.info().targetTime;
  let t = begin;
  let next = begin + 1000;
  do {
    await frame();
    const now = performance.now();
    frames.push(now - t);
    t = now;
    if (t >= next) {
      timeline.push(state());
      next += 1000;
    }
  } while (t - begin < seconds * 1000);
  timer?.stop();
  const progress = d.G.step - step;
  const actualSpeed = d.SESSION.speed;
  // Hitstop deliberately slows the battle. Measure lateness against the time that the frame loop requested.
  const requested = (d.battle.info().targetTime - startTime) * hzTarget;
  d.setSpeed(0);
  await frame();
  ob.disconnect();
  const hz = (progress * 1000) / (t - begin);
  return {
    frames,
    openingFrames,
    timeline,
    stalls,
    begin,
    progress,
    requested,
    speed,
    actualSpeed,
    thread: d.battle.info(),
    hz,
  };
}

async function sample(page: Page, path: string) {
  const profile = opt.profile ? await startProfile(page) : undefined;
  const monitor = await page.evaluateHandle(beginMonitor);
  try {
    const data = await page.evaluate(collect, {
      seconds: opt.seconds,
      speed: opt.speed,
      hzTarget: SIM_HZ,
      monitor,
      timer: profile?.timer,
    });
    const timing = await profile?.finish(path, data.frames.length, data.thread.phase === 'running');
    return { ...data, timing };
  } finally {
    await profile?.dispose();
    await monitor.dispose();
  }
}

type Opening = Awaited<ReturnType<typeof countBattle>> & { army: Awaited<ReturnType<typeof countArmy>> };

async function validateOpening(page: Page, opening: Opening, layout: LateSiege) {
  if (opt.cull === 'gpu' && !(await page.evaluate(() => window.__dbg.culling.info().active)))
    throw Error('No GPU cull');
  if (opening.active !== layout.enemies) throw Error('Not all requested attackers were alive at start');
  const { width, height } = opt.viewport;
  if (!layout.wide || opt.distance !== 180 || width * 9 !== height * 16) return;
  if (opening.visible !== layout.enemies)
    throw Error(`Only ${opening.visible} of ${layout.enemies} submitted inside the battlefield`);
  for (const [metric, n] of Object.entries(opening.army)) {
    if (n !== layout.soldiers) throw Error(`Soldiers ${metric}: ${n} of ${layout.soldiers}`);
  }
}

async function run(page: Page, start: Fixture, layout: LateSiege, name: string) {
  const errors = await watchErrors(page);
  const adapter = await stage(page, start);
  const opening = { ...(await countBattle(page, layout.enemies, start.activeFlag)), army: await countArmy(page) };
  console.log(adapter, opening);
  const path = join(dirname(opt.json), name);
  await page.screenshot({ path: `${path}-start.jpg`, quality: 92 });
  await validateOpening(page, opening, layout);
  const control = opt.hideSoldiers ? await hideSoldiers(page, opening.army) : undefined;
  const { data, started } = await capture(page, path);
  await page.screenshot({ path: `${path}-combat.jpg`, quality: 92 });
  const audit = opt.audit ? await auditCulling(page) : undefined;
  const orders = opt.orders ? await checkOrders(page, start.bytes, opt.thread === 'main') : undefined;
  if (errors.length) throw Error(errors.slice(0, 3).join('\n'));
  const worker = data.thread;
  if (worker.phase === 'failed' || (opt.thread === 'worker' && worker.phase !== 'running'))
    throw Error(worker.reason || 'No worker');
  if (worker.steps && worker.frames)
    console.log(
      '  Worker',
      worker.steps,
      'steps',
      worker.events,
      'events, avg ms',
      ((worker.apply ?? 0) / worker.frames).toFixed(2),
      'apply',
      ((worker.travel ?? 0) / worker.frames).toFixed(2),
      'round trip',
    );
  if (!data.progress) throw Error('Stopped simulation');
  const frame = durations(data.frames);
  const fps = 1000 / frame.mean;
  console.log(`  First attacks | ${describe(data.openingFrames)}`);
  console.log(
    `  ${opt.speed}x (ending at ${data.actualSpeed}x) ${fps.toFixed(1)} fps | ${describe(data.frames)} | ` +
      `${data.hz.toFixed(2)} steps/s, ` +
      `${data.progress}/${data.requested.toFixed(1)} steps, ${data.stalls.length} long frames including warmup`,
  );
  return { adapter, audit, orders, opening, control, frame, fps, started, ...data };
}

export async function display(
  start: Fixture,
  layout: LateSiege,
  name: string,
): Promise<Awaited<ReturnType<typeof run>>> {
  const browser = await launchRealGPU({ args: ['--disable-frame-rate-limit', '--disable-gpu-vsync'] });
  try {
    const page = await browser.newPage({ viewport: opt.viewport });
    page.setDefaultTimeout(120000);
    return await run(page, start, layout, name);
  } finally {
    await browser.close();
  }
}
