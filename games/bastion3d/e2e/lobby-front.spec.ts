// The launcher shows exactly the selected start, ally and difficulty-dependent hive.
import { expect, test } from '@playwright/test';
import { expectRealGPU, nextFrames, openGame, watchErrors } from '../../../e2e-utils.ts';
import { MAP_PRESETS } from '../src/data/map-presets.ts';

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
  await expect(page.locator('.map-board .front-pin.lair')).toHaveCount(0);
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

test('Iron Canyon draws its rock face on the generated cliff @perf', async ({ page }, info) => {
  const errors = await watchErrors(page);
  const canyon = MAP_PRESETS.find((p) => p.id === 'iron_canyon');
  if (!canyon) throw Error('Missing Iron Canyon preset');
  await page.setViewportSize({ width: 960, height: 640 });
  await page.addInitScript(
    (map) => localStorage.setItem('bastion3d.prefs', JSON.stringify({ lobbyMap: map, gfx: 'low' })),
    {
      ...canyon.map,
      spawn: 'center',
      start: 1,
      fog: 'off',
    },
  );
  await openGame(page, 'bastion3d');
  await expectRealGPU(page);
  await page.click('#b-start');
  await expect(page.locator('#menu')).not.toHaveAttribute('open', '', { timeout: 120_000 });
  const face = await page.evaluate(`(() => {
    const D = __dbg;
    D.setSpeed(0);
    const face = D.scene.getObjectByName('Iron Canyon terrain cliff');
    if (!face) return null;
    const { x, y, z } = face.position;
    D.CAM.fix = { pos: [x + 6, y + 6.5, z + 12], at: [x, y + 1, z] };
    return [x, z, face.children.length];
  })()`);
  expect(face).toEqual([-68.5, -28.5, 1]);
  await nextFrames(page, 4);
  await page.screenshot({ path: info.outputPath('iron-canyon-cliff-after.png') });
  await page.evaluate("__dbg.scene.getObjectByName('Iron Canyon terrain cliff').visible = false");
  await nextFrames(page, 4);
  await page.screenshot({ path: info.outputPath('iron-canyon-cliff-before.png') });
  expect(errors).toEqual([]);
});
