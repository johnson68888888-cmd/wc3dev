// Timing is opt-in. Frame, main, worker and GPU times overlap and cannot be added.
import { writeFileSync } from 'node:fs';
import type { JSHandle, Page } from '@playwright/test';
import { type Frame, joinFrames } from './profile-math.ts';
import { type GpuTimer, gpuTimer } from './timestamps.ts';
import { durations } from './timings.ts';
import { observeBattle } from './worker-time.ts';

const blank: Frame = {
  renderMs: 0,
  computeMs: 0,
  draws: 0,
  computes: 0,
  at: 0,
  step: 0,
  intervalMs: 0,
  loopMs: 0,
  replyMs: 0,
  armyMs: 0,
  soldierMs: 0,
  guestMs: 0,
  ringMs: 0,
  culled: 0,
};
async function wrapFrames({ timer, empty }: { timer: GpuTimer; empty: Frame }) {
  const d = window.__dbg;
  const renderer = d.renderer;
  const loop = renderer.getAnimationLoop();
  if (!loop) throw Error('No animation loop');
  const rows: Frame[] = [];
  let active = false;
  let last = 0;
  let spent = 0;
  d.armyProbe.active = true;
  await renderer.setAnimationLoop((time, xr) => {
    if (!active) return loop(time, xr);
    const row = { ...empty };
    timer.begin(row);
    const start = performance.now();
    loop(time, xr);
    row.at = performance.now();
    timer.end();
    row.loopMs = row.at - start;
    row.step = d.G.step;
    row.intervalMs = row.at - last;
    row.armyMs = d.armyProbe.ms;
    row.soldierMs = d.armyProbe.soldierMs;
    row.guestMs = d.armyProbe.guestMs;
    row.ringMs = d.armyProbe.ringMs;
    row.culled = d.armyProbe.culled;
    last = row.at;
    row.replyMs = d.battle.spent() - spent;
    spent += row.replyMs;
    rows.push(row);
  });
  function start() {
    last = performance.now();
    spent = d.battle.spent();
    active = true;
  }
  function stop() {
    active = false;
  }
  async function finish() {
    d.armyProbe.active = false;
    await renderer.setAnimationLoop(loop);
    await timer.finish();
    if (!rows.length || rows.some((r) => !r.draws)) throw Error('Empty GPU frame');
    return { rows, origin: performance.timeOrigin };
  }
  return { start, stop, finish };
}
export type Timer = Awaited<ReturnType<typeof wrapFrames>>;

// Repeat just the actual four-plane predicate on the final, paused formation. The traversal is included.
// This is a separate upper estimate for culling, never subtracted from an individual frame.
function testPlanes() {
  const { armyProbe, SOL } = window.__dbg;
  const { inView, radius } = armyProbe;
  const live = SOL.filter((s) => s.alive && !s.def.guest);
  function scan() {
    let count = 0;
    for (const s of live) if (inView(s.x, s.z, radius)) count++;
    return count;
  }
  const check = scan();
  const runs: number[] = [];
  for (let i = 0; i < 12; i++) {
    const at = performance.now();
    let n = 0;
    for (let j = 0; j < 32; j++) n += scan();
    if (n !== check * 32) throw Error('The paused formation changed');
    if (i > 1) runs.push((performance.now() - at) / 32);
  }
  return { soldiers: live.length, visible: check, runs };
}

function report(path: string, rows: ReturnType<typeof joinFrames>) {
  const csv = `${path}-frames.csv`;
  const lines = rows.map((r) =>
    Object.values(r)
      .map((v) => Number(v.toFixed(5)))
      .join(','),
  );
  writeFileSync(csv, [Object.keys(rows[0]).join(','), ...lines, ''].join('\n'));
  const spread = (col: keyof (typeof rows)[number]) => durations(rows.map((r) => r[col]));
  console.log('  Frame profile (ms)', rows.length, 'frames', csv);
  const metrics = [
    'mainMs',
    'loopMs',
    'replyMs',
    'armyMs',
    'soldierMs',
    'guestMs',
    'ringMs',
    'workerMs',
    'checkpointMs',
    'gpuMs',
    'renderMs',
    'computeMs',
    'culled',
  ] as const;
  const summary = Object.fromEntries(metrics.map((key) => [key, spread(key)]));
  for (const key of metrics)
    console.log('   ', key, 'mean', summary[key].mean.toFixed(3), 'p95', summary[key].p95.toFixed(3));
  return { csv, frames: rows.length, summary };
}

interface Profile {
  timer: JSHandle<Timer>;
  finish(
    path: string,
    count: number,
    hasWorker: boolean,
  ): Promise<
    ReturnType<typeof report> & {
      planes: { soldiers: number; visible: number; ms: ReturnType<typeof durations> };
      checkpoints: number[];
      turns: number[];
    }
  >;
  dispose(): Promise<void>;
}

export async function startProfile(page: Page): Promise<Profile> {
  const worker = await observeBattle(page);
  const device = await gpuTimer(page);
  const timer = await page.evaluateHandle(wrapFrames, { timer: device, empty: blank });
  async function finish(path: string, count: number, hasWorker: boolean) {
    const work = await worker?.();
    if (hasWorker && !work?.spans.length) throw Error('Missing battle worker timings');
    const { rows, origin } = await timer.evaluate((t) => t.finish());
    if (rows.length !== count) throw Error(`${rows.length} GPU frames for ${count} display frames`);
    const frames = joinFrames(rows, origin, work);
    if (hasWorker && frames.every((r) => !r.battleMs)) throw Error('Worker timeline mismatch');
    const plane = await page.evaluate(testPlanes);
    const offset = work ? origin - work.origin : 0;
    const start = rows[0].at + offset - rows[0].intervalMs;
    const end = rows[rows.length - 1].at + offset;
    const complete = work?.spans.filter((s) => s.start >= start && s.end <= end) ?? [];
    const checkpoints = complete.filter((s) => s.end > s.picture).map((s) => s.end - s.picture);
    const turns = complete.map((s) => s.picture - s.start);
    const planes = { soldiers: plane.soldiers, visible: plane.visible, ms: durations(plane.runs) };
    return { ...report(path, frames), planes, checkpoints, turns };
  }
  async function dispose() {
    await Promise.all([device.dispose(), timer.dispose()]);
  }
  return { timer, finish, dispose };
}
