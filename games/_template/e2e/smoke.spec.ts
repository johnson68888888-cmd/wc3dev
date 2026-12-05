// Playwright smoke tests for the template (run against dist/_template.html): start, walk, autosave + continue.
import { expect, test } from '@playwright/test';
import { distUrl, expectInBudget, expectNoWebGPUMessage, watchErrors } from '../../../e2e-utils.ts';

type World = { phase: string; x: number; z: number; tx: number; tz: number; score: number };
type Handle = { __game?: { sim: { world: World }; saves: { get(slot: string): Promise<unknown> } } };

test('template: without WebGPU it asks for a current browser', ({ page }) => expectNoWebGPUMessage(page, '_template'));

test('template: start, tap the ground, the player walks there', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto(distUrl('_template', '#webgl#perf'));
  await page.click('#start');
  await page.waitForFunction(() => (window as Handle).__game?.sim.world.phase === 'play');
  await page.mouse.click(900, 600);
  await page.waitForFunction(() => {
    const w = (window as Handle).__game?.sim.world;
    return !!w && Math.hypot(w.x, w.z) > 2;
  });
  await expect(page.locator('#start')).toBeHidden();
  await expectInBudget(page);
  expect(errors).toEqual([]);
});

test('template: hiding the page autosaves the round; after a reload the menu continues it', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto(distUrl('_template', '#webgl'));
  await page.click('#start');
  await page.waitForFunction(() => (window as Handle).__game?.sim.world.phase === 'play');
  await page.mouse.click(900, 600);
  // the move command applies at the next sim step
  await page.waitForFunction(() => {
    const w = (window as Handle).__game?.sim.world;
    return !!w && Math.hypot(w.tx, w.tz) > 2;
  });
  const target = await page.evaluate(() => {
    const w = (window as Handle).__game?.sim.world as World;
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
    return [w.tx, w.tz];
  });
  // the put is asynchronous
  await page.waitForFunction(async () => !!(await (window as Handle).__game?.saves.get('auto')));
  await page.reload();
  await page.click('#resume');
  await page.waitForFunction(() => (window as Handle).__game?.sim.world.phase === 'play');
  const w = await page.evaluate(() => (window as Handle).__game?.sim.world as World);
  expect([w.tx, w.tz]).toEqual(target);
  expect(errors).toEqual([]);
});
