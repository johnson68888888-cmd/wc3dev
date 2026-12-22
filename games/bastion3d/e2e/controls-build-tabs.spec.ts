// Page-local building keys, cancellation and favorite edits on the actual command card.
import { expect, test } from '@playwright/test';
import { ev, frames, open } from './view.ts';

test('build categories use the spare console margin across fullscreen, HUD zoom and window changes', async ({
  page,
}) => {
  const errors = await open(page, (s) => page.click(s));
  await page.keyboard.press('KeyB');
  const tabs = page.locator('.build-tabs');
  await tabs.getByText('防御').click();
  for (const [width, height, docked] of [
    [3840, 2160, true],
    [3840, 2000, true],
    [3440, 1440, true],
    [1920, 1080, true],
    [1280, 720, true],
    [1280, 800, false],
  ] as const) {
    await page.setViewportSize({ width, height });
    // Chromium headless shell cannot resize a window while it is in fullscreen.
    await page.locator('#top [aria-label="全屏显示"]').click();
    await expect(page.locator('#top [aria-label="退出全屏"]')).toBeVisible();
    await frames(page);
    const card = await page.locator('#card').boundingBox();
    const rail = await tabs.boundingBox();
    if (!card || !rail) throw new Error('missing build grid');
    if (docked) {
      expect(rail.x).toBeGreaterThan(card.x + card.width);
      expect(rail.y).toBeGreaterThanOrEqual(card.y);
      expect(rail.y + rail.height).toBeLessThanOrEqual(card.y + card.height);
    } else expect(rail.y + rail.height).toBeLessThan(card.y);
    await expect(tabs.getByText('防御')).toHaveAttribute('aria-pressed', 'true');
    expect(
      await tabs
        .locator('button')
        .evaluateAll((buttons) =>
          buttons.every((b) => b.getBoundingClientRect().right < innerWidth && b.scrollWidth <= b.clientWidth),
        ),
    ).toBe(true);
    await page.locator('#top [aria-label="退出全屏"]').click();
    await expect(page.locator('#top [aria-label="全屏显示"]')).toBeVisible();
    await expect.poll(() => page.evaluate(() => !document.fullscreenElement)).toBe(true);
  }
  await page.setViewportSize({ width: 1920, height: 1080 });
  await frames(page);
  await tabs.getByText('经济').click();
  await page.keyboard.press('Digit2');
  expect(await ev(page, '__dbg.place.key')).toBe('saw');
  expect(errors).toEqual([]);
});

test('each build category starts at 1 and ignores empty slots', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await page.keyboard.press('KeyB');
  const tabs = page.locator('.build-tabs button');
  await expect(tabs).toHaveText(['经济', '军事', '防御', '辅助', '奇迹', '常用']);
  const key = () => ev(page, '__dbg.place.key');
  for (const [i, first] of ['house', 'barracks', 'wall', 'shop', 'lordAltar', 'house'].entries()) {
    await tabs.nth(i).click();
    expect(await key()).toBeNull();
    await expect(page.locator('#card [data-key]').first()).toHaveAttribute('data-key', first);
    await expect(page.locator('#card .k').first()).toHaveText('1');
    await page.keyboard.press('BracketLeft');
    expect(await key()).toBeNull();
    await page.keyboard.press('Digit1');
    // The wonder stays locked until a field boss has fallen.
    expect(await key()).toBe(first === 'lordAltar' ? null : first);
  }
  await tabs.nth(0).click();
  await page.locator('#card [data-key=well]').click({ button: 'right' });
  await tabs.last().click();
  const added = page.locator('#card [data-key=well]');
  // Frost tower and gate already occupy both brackets.
  await expect(added.locator('.k')).toHaveText('\\');
  await page.keyboard.press('Backslash');
  expect(await key()).toBe('well');
  await added.click({ button: 'right' });
  await expect(added).toHaveCount(0);
  expect(await key()).toBeNull();
  const favorites = page.locator('#card [data-key]');
  const count = await favorites.count();
  // Construction may be locked (ballista needs barracks). The context action must still work on the visible tile.
  for (let i = count; i > 0; i--) {
    const box = await favorites.first().boundingBox();
    if (!box) throw new Error('missing favorite');
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2, { button: 'right' });
    await expect(favorites).toHaveCount(i - 1);
  }
  await expect(page.locator('.build-empty')).toBeVisible();
  await page.keyboard.press('Digit1');
  expect(await key()).toBeNull();
  await tabs.nth(2).click();
  await page.locator('#card [data-key=swall]').click({ button: 'right' });
  await tabs.last().click();
  await expect(favorites).toHaveCount(1);
  await expect(favorites.locator('.k')).toHaveText('1');
  expect(await ev(page, "JSON.parse(localStorage.getItem('bastion3d.prefs')).buildFavorites")).toEqual(['swall']);
  expect(errors).toEqual([]);
});
