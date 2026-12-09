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
