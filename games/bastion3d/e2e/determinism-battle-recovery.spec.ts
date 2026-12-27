// Real inline worker and waves. Accelerate the display clock only, never set the step
// counter or skip simulation work. Keep the base alive so the test reaches ten minutes.
import { expect, type Page, test } from '@playwright/test';
import { BATTLE_THREAD } from '../src/data/settings.ts';
import { open } from './view.ts';

async function tenMinutes(page: Page): Promise<void> {
  await page.evaluate(() => {
    const d = window.__dbg;
    d.newGame(1, 961, d.G.map, d.G.rules);
    if (d.cheat('god')) throw Error('Expected god mode');
    d.battle.configure('worker');
  });
  await page.evaluate(async () => {
    const d = window.__dbg;
    const start = performance.now();
    while (d.battle.info().phase !== 'running') {
      if (d.battle.info().phase === 'failed' || performance.now() - start > 8000) {
        throw Error(JSON.stringify({ ...d.battle.info(), founded: d.G.founded, started: d.SESSION.started }));
      }
      await new Promise(requestAnimationFrame);
    }
  });
  await page.evaluate(async () => {
    const d = window.__dbg;
    if (d.cheat('wood 75')) throw Error('Expected an order after handoff');
    await d.battle.replay();
    d.SESSION.speed = 60; // the normal frame cap and the two-turn channel are still in force
    while (true) {
      await new Promise(requestAnimationFrame);
      const b = d.battle.info();
      if (b.phase !== 'running' || d.G.over || !d.SESSION.speed) throw Error(JSON.stringify(b));
      if (b.steps !== d.G.step) throw Error('Missing worker step');
      if (b.steps >= d.SIM_HZ * 600) break;
    }
    d.setSpeed(0);
    await d.battle.replay(); // fence the last two in-flight turns
  });
  // Fault inside the next interval, not on an exact boundary with no steps to replay.
  await page.evaluate(async () => {
    const d = window.__dbg;
    d.setSpeed(1);
    while (d.G.step - (d.battle.info().checkpointStep ?? 0) < 5) await new Promise(requestAnimationFrame);
    d.setSpeed(0);
    await d.battle.replay();
  });
}

test('ten minutes after handoff a lost worker replays at most one recovery interval', async ({ page }) => {
  const errors = await open(page, (id) => page.locator(id).click());
  const [worker] = await Promise.all([page.waitForEvent('worker'), tenMinutes(page)]);
  const before = await page.evaluate(async () => {
    const d = window.__dbg;
    const ids = d.SOL.filter((s) => s.alive).map((s) => s.id);
    const why = d.command({ t: 'halt', kind: 'hold', ids });
    if (why) throw Error(why);
    const file = await d.battle.replay();
    if (!file) throw Error('No authoritative replay');
    return { steps: file.steps, hash: file.hash, log: file.log };
  });
  // Exercise the real error channel. terminate() alone does not notify a worker's owner.
  await worker.evaluate(() => {
    setTimeout(() => {
      throw Error('Battle recovery probe');
    }, 0);
  });
  await page.waitForFunction(() => window.__dbg.battle.info().phase === 'failed', undefined, { timeout: 10000 });
  const result = await page.evaluate((file) => {
    const d = window.__dbg;
    const b = d.battle.info();
    return {
      reason: b.reason,
      steps: b.steps,
      phase: b.phase,
      checkpoints: b.checkpoints,
      checkpoint: b.checkpointStep,
      tail: b.recoverySteps,
      recoverMs: b.recoveryMs,
      hostMaxMs: b.checkpointHostMax,
      delayMaxMs: b.checkpointDelayMax,
      hz: d.SIM_HZ,
      step: d.G.step,
      wave: d.G.wave,
      enemies: d.Z.n,
      matched: file.steps === d.G.step && file.hash === d.stateHash(),
      log: file.log.length >= 3 && JSON.stringify(d.CMD.log) === JSON.stringify(file.log),
    };
  }, before);
  expect(result.reason).toContain('Battle recovery probe');
  console.log('battle recovery (ms)', JSON.stringify(result));
  expect(result).toMatchObject({ phase: 'failed', matched: true, log: true });
  expect(result.steps).toBeGreaterThanOrEqual(result.hz * 600);
  expect(result.checkpoints).toBeGreaterThanOrEqual(Math.floor(600 / BATTLE_THREAD.checkpointSeconds));
  expect(result.tail).toBe(result.step - (result.checkpoint ?? 0));
  expect(result.tail).toBeGreaterThan(0);
  expect(result.tail).toBeLessThanOrEqual(BATTLE_THREAD.checkpointSeconds * result.hz);
  expect(errors).toEqual([]);
});
