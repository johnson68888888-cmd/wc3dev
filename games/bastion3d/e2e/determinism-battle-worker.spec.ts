// Built single file, real Worker. Validate a moving handoff, queued orders during pause,
// a save and a replay. The final comparison runs the ordinary sim in the main realm.
import { expect, type Page, test } from '@playwright/test';
import { WATCH } from '../src/data/settings.ts';
import { open } from './view.ts';

test('5x backs off before the worker timeout when only the off-thread simulation stalls', async ({ page }) => {
  const errors = await open(page, (id) => page.locator(id).click());
  const [worker] = await Promise.all([
    page.waitForEvent('worker'),
    page.evaluate(() => {
      const d = window.__dbg;
      if (d.command({ t: 'deputy', on: true, level: 4 })) throw Error('Could not enable full deputy');
      d.battle.configure('worker');
    }),
  ]);
  await page.waitForFunction(() => window.__dbg.battle.info().phase === 'running');
  // Keep the renderer and main clock running. Deliberately withhold every reply from this paused step.
  await worker.evaluate(() => {
    self.onmessage = null;
  });
  const result = await page.evaluate(async (fast) => {
    const d = window.__dbg;
    const before = d.battle.info();
    d.setSpeed(fast);
    const selected = d.SESSION.speed;
    while (d.SESSION.speed === fast && d.battle.info().targetTime - before.targetTime < 10)
      await new Promise(requestAnimationFrame);
    const after = d.battle.info();
    return {
      selected,
      speed: d.SESSION.speed,
      progress: after.progress,
      phase: after.phase,
      wanted: (after.targetTime - before.targetTime) * d.SIM_HZ,
      steps: d.G.step,
    };
  }, WATCH.fast);
  console.log('Slow battle worker', result);
  expect(result).toMatchObject({ selected: WATCH.fast, speed: WATCH.normal, progress: 0, phase: 'running' });
  expect(result.wanted).toBeGreaterThanOrEqual(WATCH.windowSteps);
  expect(errors).toEqual([]);
});

async function waitForTransfer(page: Page): Promise<void> {
  await page.evaluate(() => {
    const d = window.__dbg;
    d.battle.configure('worker');
    d.setSpeed(1);
  });
  await page.waitForFunction(
    () => window.__dbg.battle.info().phase === 'starting' || window.__dbg.battle.info().phase === 'running',
  );
  await page.evaluate(() => {
    const d = window.__dbg;
    const ids = d.SOL.filter((s) => s.alive).map((s) => s.id);
    const result = d.command({ t: 'order', kind: 'move', x: 12, z: 8, ids });
    if (result) throw Error(result);
  });
  await page.waitForFunction(() => {
    const v = window.__dbg.battle.info();
    return (v.steps ?? 0) >= 8 || v.phase === 'failed';
  });
  const phase = await page.evaluate(() => {
    const d = window.__dbg;
    d.setSpeed(0);
    return d.battle.info().phase;
  });
  expect(phase).toBe('running');
}

test('the live clock hands over input at a step boundary without dropping orders or saves', async ({ page }) => {
  const errors = await open(page, async (id) => page.locator(id).click());
  await waitForTransfer(page);
  const check = await page.evaluate(async () => {
    const d = window.__dbg;
    const r = d.SOL.filter((s) => s.alive);
    d.sel.units.clear();
    for (const s of r) d.sel.units.add(s);
    const ids = r.map((s) => s.id);
    const moved = d.command({ t: 'order', kind: 'move', x: 6, z: -12, ids });
    const queued = d.command({ t: 'order', kind: 'move', x: -10, z: 5, queued: true, ids });
    const save = await d.battle.save();
    const file = await d.battle.replay();
    if (!save || !file) throw Error('Battle files missing');
    const stats = d.battle.info();
    const result = {
      moved,
      queued,
      orders: stats.orders,
      errors: stats.errors,
      kept: r.every((s) => d.SOL[s.slot] === s && d.sel.units.has(s)),
      pending: r.every((s) => s.qn === 1 && s.queue[0].kind === 'move'),
      last: file.log.slice(-2).map((e) => [e.step, e.cmd.t]),
      step: d.G.step,
      log: d.CMD.log.length === file.log.length,
      saved: save.log.length === file.log.length,
    };
    d.loadGame(save, { owned: true });
    d.battle.configure('main');
    const read = d.stateHash();
    d.replayGame(file.diff, file.seed, file.log, file.steps, file.map, file.rules);
    return { ...result, read, replayed: d.stateHash(), hash: file.hash };
  });
  expect(check).toMatchObject({ moved: '', queued: '', kept: true, pending: true, log: true, saved: true, errors: 0 });
  expect(check.orders).toBeGreaterThan(0);
  expect(check.last).toEqual([
    [check.step, 'order'],
    [check.step, 'order'],
  ]);
  expect(check.read).toBe(check.hash);
  expect(check.replayed).toBe(check.hash);
  expect(errors).toEqual([]);
});

async function queueConstruction(page: Page): Promise<void> {
  const order = await page.evaluate(async () => {
    const d = window.__dbg;
    const before = d.G.wallet[0].gold;
    const build = { t: 'build', key: 'barracks', x: 7, z: 7 } as const;
    const result = [d.command(build), d.command(build)];
    // The second attempt collides with the first. It must not charge, run its callback or enter the log.
    const atSite = d.battle.save();
    const other = d.command({ t: 'build', key: 'house', x: -8, z: 6 });
    const first = await atSite;
    const last = await d.battle.save();
    if (!first || !last) throw Error('Missing construction snapshot');
    const b = d.BLD.find((b) => b.alive && !b.f && b.def.key === 'barracks');
    return {
      result,
      other,
      spent: before - first.g.wallet[0].gold,
      cost: b?.def.gold,
      refs: d.BLD.length === last.bld.length,
      checks: d.battle.info().errors,
      delta: last.log.length - first.log.length,
      first: first.bld.at(-1)?.def,
      last: last.bld.at(-1)?.def,
    };
  });
  expect(order).toMatchObject({
    result: ['', ''],
    other: '',
    refs: true,
    checks: 1,
    delta: 1,
    first: 'barracks',
    last: 'house',
  });
  expect(order.spent).toBe(order.cost);
}

async function trainOne(page: Page): Promise<number> {
  await page.evaluate(() => window.__dbg.setSpeed(5));
  await page.waitForFunction(() => window.__dbg.BLD.some((b) => !b.f && b.done && b.def.key === 'barracks'));
  const r = await page.evaluate(async () => {
    const d = window.__dbg;
    d.setSpeed(0);
    await d.battle.save();
    const b = d.BLD.find((b) => !b.f && b.done && b.def.key === 'barracks');
    if (!b) throw Error('Missing barracks');
    const id = b.id;
    const queue = { t: 'train', id, unit: 'ranger' } as const;
    const a = d.command({ t: 'rally', id, x: 11, z: 4 });
    const b1 = d.command(queue);
    const b2 = d.command(queue);
    const both = await d.battle.save();
    const cancel = d.command({ t: 'cancelTrain', id, index: 0 });
    const one = await d.battle.save();
    return {
      count: d.SOL.length,
      result: [a, b1, b2, cancel],
      both: both?.bld[id].queue,
      final: one?.bld[id].queue,
      view: b.queue,
      rally: b.rally,
      stable: b === d.BLD[id],
    };
  });
  expect(r).toMatchObject({
    result: ['', '', '', ''],
    both: ['ranger', 'ranger'],
    final: ['ranger'],
    view: ['ranger'],
    stable: true,
    rally: [11, 4],
  });
  return r.count;
}

test('worker construction, queue, rally and training agree with both save and replay', async ({ page }) => {
  const errors = await open(page, async (id) => page.locator(id).click());
  await page.evaluate(() => {
    const d = window.__dbg;
    d.command({ t: 'deputy', on: false });
    d.cheat('gold 1000');
    d.cheat('wood 1000');
    d.battle.configure('worker');
  });
  await page.waitForFunction(() => window.__dbg.battle.info().phase === 'running');
  await queueConstruction(page);
  const count = await trainOne(page);
  await page.evaluate(() => window.__dbg.setSpeed(5));
  await page.waitForFunction((n) => window.__dbg.SOL.length > n, count);
  const result = await page.evaluate(async () => {
    const d = window.__dbg;
    d.setSpeed(0);
    const save = await d.battle.save();
    const file = await d.battle.replay();
    if (!save || !file) throw Error('Missing trained army');
    const troops = d.SOL.map((s) => [s.id, s.x, s.z, s.def.key]);
    d.loadGame(save, { owned: true });
    d.battle.configure('main');
    const hash = d.stateHash();
    const restored = d.SOL.map((s) => [s.id, s.x, s.z, s.def.key]);
    d.replayGame(file.diff, file.seed, file.log, file.steps, file.map, file.rules);
    return { hash, expected: file.hash, replay: d.stateHash(), troops, restored };
  });
  expect(result.troops).toEqual(result.restored);
  expect(result.hash).toEqual(result.expected);
  expect(result.replay).toEqual(result.expected);
  expect(errors).toEqual([]);
});
