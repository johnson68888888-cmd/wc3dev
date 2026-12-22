// The launcher shows exactly the selected start, the ally and the hive of the horde rule.
import { expect, test } from '@playwright/test';
import { openGame, watchErrors } from '../../../e2e-utils.ts';

test('choose a campaign base, preview dense forest, deploy and return to custom terrain', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await openGame(page, 'bastion3d', '#nodraw');
  await page.click('[data-preset="endless_plains"]');
  await expect(page.locator('[data-map="size:vast"]')).toHaveText('512');
  await expect(page.locator('#map-preview')).toHaveAttribute('data-n', '512', { timeout: 60000 });
  await expect(page.locator('.battle-preview header')).toContainText('全中立');
  await page.click('[data-preset="iron_canyon"]');
  await expect(page.locator('.map-board .front-pin.mouth')).toHaveCount(2);
  // Every difficulty raises the horde's base; only the fixed waves of the world rules go without one.
  await expect(page.locator('.map-board .front-pin.lair')).toHaveCount(1);
  await page.click('#menu [data-tab="rules"]');
  await page.click('[data-rule="horde:off"]');
  await page.click('#menu [data-tab="play"]');
  await expect(page.locator('.map-board .front-pin.lair')).toHaveCount(0);
  await page.click('#menu [data-tab="rules"]');
  await page.click('[data-rule="horde:auto"]');
  await page.click('#menu [data-tab="play"]');
  await page.click('[data-base="1"]');
  await page.click('[data-rule="allies:true"]');
  await page.click('[data-diff="2.5"]');
  await page.click('[data-map="size:vast"]');
  await page.click('[data-map="trees:lush"]');
  await page.click('[data-map="weather:rain"]');
  await expect(page.locator('.map-board .front-pin.lair')).toHaveCount(1);
  await expect(page.locator('.ally-flag')).toHaveCount(1);
  await expect(page.locator('#map-preview')).toHaveAttribute('data-n', '512', { timeout: 60000 });
  expect(await page.locator('.battle-layout').evaluate((e) => e.scrollHeight - e.clientHeight)).toBeLessThanOrEqual(1);
  await page.click('#b-start');
  await expect(page.locator('#menu')).not.toHaveAttribute('open', '', { timeout: 120000 });
  expect(await page.evaluate('__dbg.G.map')).toMatchObject({ start: 1, trees: 'lush', weather: 'rain', size: 'vast' });
  expect(await page.evaluate('__dbg.BLD.filter(b=>b.def.key==="cc").length')).toBe(2);
  expect(await page.evaluate('__dbg.BLD.filter(b=>b.def.key==="hive").length')).toBe(1);
  await page.evaluate('__dbg.gameOver(false)');
  await page.click('#b-other');
  await expect(page.locator('[data-base="1"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#b-custom');
  await expect(page.locator('#map-seed')).toBeVisible();
  expect(errors).toEqual([]);
});
