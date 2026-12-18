// Playwright: the first-time hint callout sits fully above the bottom console at common viewport sizes.
import { expect, test } from '@playwright/test';
import { ev, frames, open } from './view.ts';

for (const [w, h] of [
  [1920, 1080],
  [1366, 768],
] as const) {
  test(`hint bubble stays above the console at ${w}x${h}`, async ({ page }) => {
    await page.setViewportSize({ width: w, height: h });
    const errors = await open(page, (s) => page.click(s));
    await ev(
      page,
      `const p = __dbg.groundAt(${w / 3}, ${h / 3}, new (__dbg.camera.position.constructor)());
      __dbg.placeBuilding('tower', p.x, p.z, false);
      for (let i = 0; i < 3; i++) __dbg.simStep(1 / __dbg.SIM_HZ);`,
    );
    await frames(page);
    const bubble = page.locator('#hint[data-hint="placed"]');
    await expect(bubble).toBeVisible();
    const box = await bubble.boundingBox();
    const bar = await page.locator('#console').boundingBox();
    const text = await bubble.locator('p').boundingBox();
    if (!(box && bar && text)) throw new Error('hint or console not laid out');
    expect(box.y + box.height).toBeLessThanOrEqual(bar.y);
    expect(text.y + text.height).toBeLessThanOrEqual(bar.y);
    expect(errors).toEqual([]);
  });
}

test('a night hint clears the full wave plaque, including its phase label', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(page, '__dbg.EV.emit(38,0,0,0,1); __dbg.simStep(1 / __dbg.SIM_HZ)');
  const hint = page.locator('#hint');
  await expect(hint).toBeVisible();
  const bubble = await hint.boundingBox();
  const wave = await page.locator('#c-wave').boundingBox();
  if (!(bubble && wave)) throw new Error('missing hint or wave');
  expect(bubble.y).toBeGreaterThanOrEqual(wave.y + wave.height);
  expect(errors).toEqual([]);
});

test('boss health bar clears the wave plaque and toasts sit below the boss bar', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(page, '__dbg.cheat("wave " + __dbg.G.rules.waves); __dbg.setSpeed(3);');
  const boss = page.locator('#bossbar');
  await expect(boss).toBeVisible({ timeout: 20_000 });
  await ev(page, '__dbg.setSpeed(0);');
  await frames(page);
  const wave = await page.locator('#c-wave').boundingBox();
  const bar = await boss.boundingBox();
  const msgs = await page.locator('#msgs').boundingBox();
  if (!(wave && bar && msgs)) throw new Error('missing wave, bossbar, or msgs');
  expect(bar.y).toBeGreaterThanOrEqual(wave.y + wave.height);
  expect(msgs.y).toBeGreaterThanOrEqual(bar.y + bar.height);
  expect(errors).toEqual([]);
});
