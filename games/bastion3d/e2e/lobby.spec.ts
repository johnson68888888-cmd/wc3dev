// Lobby: map settings in the start menu preview the layout and the game starts on the picked map; the end screen
// can go back to the lobby.
import { expect, test } from '@playwright/test';
import { openGame, watchErrors } from '../../../e2e-utils.ts';

test('lobby: pick size, water, relief, biome, weather and seed; preview; start builds that map', async ({ page }) => {
  const errors = await watchErrors(page);
  await openGame(page, 'bastion3d', '#nodraw');
  const preview = page.locator('#map-preview');
  await expect(preview).toHaveAttribute('data-n', '192', { timeout: 60_000 });
  for (const k of ['size:small', 'water:lakes', 'relief:highland', 'biome:snow', 'weather:rain']) {
    await page.click(`[data-map="${k}"]`);
    await expect(page.locator(`[data-map="${k}"]`)).toHaveAttribute('aria-pressed', 'true');
  }
  await page.fill('#map-seed', '42');
  await page.press('#map-seed', 'Enter');
  await expect(preview).toHaveAttribute('data-n', '144', { timeout: 60_000 });
  await page.click('#b-start');
  await expect(page.locator('#menu')).not.toHaveAttribute('open', '', { timeout: 120_000 });
  const map = {
    seed: 42,
    size: 'small',
    water: 'lakes',
    relief: 'highland',
    biome: 'snow',
    weather: 'rain',
    fog: 'on',
  };
  expect(await page.evaluate('__dbg.G.map')).toEqual(map);
  // the end screen: 换地图 goes back to the lobby, which keeps the picked map
  await page.evaluate('__dbg.gameOver(false)');
  await expect(page.locator('#end')).toHaveAttribute('open', '', { timeout: 20_000 });
  await page.click('#b-other');
  await expect(page.locator('#menu')).toHaveAttribute('open', '');
  await expect(page.locator('#map-seed')).toHaveValue('42');
  await page.click('#b-roll');
  await expect(page.locator('#map-seed')).not.toHaveValue('42');
  expect(errors).toEqual([]);
});
