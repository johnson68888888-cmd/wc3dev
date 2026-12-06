// Playwright smoke tests for the template (run against dist/_template.html): start, walk (mouse, touch), autosave.
import { expect, type Page, test } from '@playwright/test';
import { distUrl, expectInBudget, expectNoWebGPUMessage, expectPipelines, watchErrors } from '../../../e2e-utils.ts';

type World = { phase: string; x: number; z: number; tx: number; tz: number; score: number };
type Handle = { __dbg?: { sim: { world: World }; saves: { get(slot: string): Promise<unknown> } } };

/** Opens the page, starts a round and taps the ground away from the player. */
async function startAndTap(page: Page, hash: string): Promise<void> {
  await page.goto(distUrl('_template', hash));
  await page.click('#start');
  await page.waitForFunction(() => (window as unknown as Handle).__dbg?.sim.world.phase === 'play');
  await page.mouse.click(900, 600);
}

test('template: without WebGPU it asks for a current browser', ({ page }) => expectNoWebGPUMessage(page, '_template'));

test('template: start, tap the ground, the player walks there', async ({ page }) => {
  const errors = await watchErrors(page);
  await startAndTap(page, '#webgl#perf');
  const noNewPipelines = await expectPipelines(page);
  await page.waitForFunction(() => {
    const w = (window as unknown as Handle).__dbg?.sim.world;
    return !!w && Math.hypot(w.x, w.z) > 2;
  });
  await expect(page.locator('#start')).toBeHidden();
  // the round clock counts whole seconds down from the round length
  await expect(page.locator('#time')).toHaveText(/^剩余 \d+ 秒$/);
  await expectInBudget(page);
  await noNewPipelines();
  expect(errors).toEqual([]);
});

test.describe('touch', () => {
  test.use({ hasTouch: true });
  test('template: a tap on the ground walks the player there', async ({ page }) => {
    const errors = await watchErrors(page);
    await page.goto(distUrl('_template', '#webgl'));
    await page.locator('#start').tap();
    await page.waitForFunction(() => (window as unknown as Handle).__dbg?.sim.world.phase === 'play');
    await page.touchscreen.tap(900, 600);
    await page.waitForFunction(() => {
      const w = (window as unknown as Handle).__dbg?.sim.world;
      return !!w && Math.hypot(w.tx, w.tz) > 2;
    });
    expect(errors).toEqual([]);
  });
});

test('template: hiding the page autosaves the round; after a reload the menu continues it', async ({ page }) => {
  const errors = await watchErrors(page);
  await startAndTap(page, '#webgl');
  // the move command applies at the next sim step
  await page.waitForFunction(() => {
    const w = (window as unknown as Handle).__dbg?.sim.world;
    return !!w && Math.hypot(w.tx, w.tz) > 2;
  });
  const target = await page.evaluate(() => {
    const w = (window as unknown as Handle).__dbg?.sim.world as World;
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    return [w.tx, w.tz];
  });
  // the put is asynchronous
  await page.waitForFunction(async () => !!(await (window as unknown as Handle).__dbg?.saves.get('auto')));
  await page.reload();
  await page.click('#resume');
  await page.waitForFunction(() => (window as unknown as Handle).__dbg?.sim.world.phase === 'play');
  const w = await page.evaluate(() => (window as unknown as Handle).__dbg?.sim.world as World);
  expect([w.tx, w.tz]).toEqual(target);
  expect(errors).toEqual([]);
});
