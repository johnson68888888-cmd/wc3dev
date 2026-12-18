// Page-local building keys, cancellation and favorite edits on the actual command card.
import { expect, test } from '@playwright/test';
import { ev, open } from './view.ts';

test('each build category starts at 1 and ignores empty slots', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await page.keyboard.press('KeyB');
  const tabs = page.locator('.build-tabs button');
  await expect(tabs).toHaveText(['经济', '军事', '防御', '辅助', '常用']);
  const key = () => ev(page, '__dbg.place.key');
  for (const [i, first] of ['house', 'barracks', 'wall', 'shop', 'house'].entries()) {
    await tabs.nth(i).click();
    expect(await key()).toBeNull();
    await expect(page.locator('#card [data-key]').first()).toHaveAttribute('data-key', first);
    await expect(page.locator('#card .k').first()).toHaveText('1');
    await page.keyboard.press('BracketLeft');
    expect(await key()).toBeNull();
    await page.keyboard.press('Digit1');
    expect(await key()).toBe(first);
  }
  await tabs.nth(0).click();
  await page.locator('#card [data-key=well]').click({ button: 'right' });
  await tabs.last().click();
  const added = page.locator('#card [data-key=well]');
  await expect(added.locator('.k')).toHaveText('[');
  await page.keyboard.press('BracketLeft');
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
