// Playwright smoke tests for bastion3d (run against dist/bastion3d.html).
import { expect, test } from '@playwright/test';
import { distUrl, watchErrors } from '../../../e2e-utils.ts';

type TestResult = { pass: number; fail: number; results: { name: string; ok: boolean; info: string }[] };

test('loads and starts a game', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto(distUrl('bastion3d'));
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 120_000 });
  await page.click('#b-start');
  await expect(page.locator('#menu')).toBeHidden();
  expect(errors).toEqual([]);
});

test('in-browser view checks pass (#test-quick)', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.goto(distUrl('bastion3d', '#test-quick'));
  const r = (await (
    await page.waitForFunction(() => (window as { __TEST?: TestResult }).__TEST, null, {
      timeout: 540_000,
      polling: 1000,
    })
  ).jsonValue()) as TestResult;
  expect(r.results.filter((t) => !t.ok)).toEqual([]);
  expect(r.pass).toBeGreaterThanOrEqual(9);
  expect(errors).toEqual([]);
});

test('performance checks pass (#test) @perf', async ({ page }) => {
  await page.goto(distUrl('bastion3d', '#test'));
  const r = (await (
    await page.waitForFunction(() => (window as { __TEST?: TestResult }).__TEST, null, {
      timeout: 540_000,
      polling: 1000,
    })
  ).jsonValue()) as TestResult;
  expect(r.results.filter((t) => !t.ok)).toEqual([]);
});
