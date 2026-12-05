// Playwright smoke tests for the boss viewer (dist/boss.html).
import { expect, test } from '@playwright/test';
import {
  expectInBudget,
  expectNoWebGPUMessage,
  openGame,
  PHONE_BUDGET,
  PIPELINE_BUDGET,
  pipelineCount,
  watchErrors,
} from '../../../e2e-utils.ts';

// draw counts depend on the aspect ratio, not the size; fewer pixels to software-render
test.use({ viewport: { width: 640, height: 400 } });

test('boss viewer loads and the act buttons drive the boss', async ({ page }) => {
  const errors = await watchErrors(page);
  // cloud browsers have no WebGPU adapter: run the WebGPU renderer on its WebGL 2 backend
  await openGame(page, 'boss', '#webgl#perf');
  const pipelines = await pipelineCount(page);
  expect(pipelines).toBeLessThanOrEqual(PIPELINE_BUDGET);
  await expect(page.locator('#b-walk')).toHaveAttribute('aria-current', 'true');
  await page.click('#b-roar');
  await expect(page.locator('#b-roar')).toHaveAttribute('aria-current', 'true');
  await expect(page.locator('#b-auto')).toHaveAttribute('aria-pressed', 'false');
  await page.click('#b-snd');
  await expect(page.locator('#b-snd')).toHaveText('声音：开');
  await expect(page.locator('#stats')).toContainText('FPS');
  // fits the phone budget at full detail (rigid-skinned boss: 61 calls, 1.1 M triangles)
  await expectInBudget(page, PHONE_BUDGET);
  expect(await pipelineCount(page), 'pipelines compiled after warm-up').toBe(pipelines);
  expect(errors).toEqual([]);
});

test('boss viewer asks for a newer browser when WebGPU is missing', ({ page }) => expectNoWebGPUMessage(page, 'boss'));
