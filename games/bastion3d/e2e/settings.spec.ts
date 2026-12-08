// Playwright: the 设置 popover: rebinding a key (swap, card label, the new key orders, kept after a reload), graphics
// presets, health bars, volumes, choices shown as selected at once, HUD scale and camera speed, mouse lock with the
// drawn cursor.
import { expect, type Page, test } from '@playwright/test';
import { ev, open, soldierPoints } from './view.ts';

const tab = async (page: Page, name: string): Promise<void> => {
  if (!(await page.locator('#prefs').evaluate((e) => e.matches(':popover-open')))) await page.click('#prefs-btn');
  await page.click(`#prefs [data-tab="${name}"]`);
};
/** The choice row's pressed button text (one per row), so a pick shows as selected at once. */
const picked = (page: Page): Promise<string[]> =>
  page.locator('#prefs .pick [aria-pressed="true"]').evaluateAll((b) => b.map((e) => e.textContent ?? ''));
const stored = async (page: Page): Promise<Record<string, unknown>> =>
  JSON.parse((await ev<string>(page, "localStorage.getItem('bastion3d.prefs')")) ?? '{}');

test('keys: rebinding swaps, relabels the card and orders with the new key; kept after a reload', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await tab(page, 'keys');
  await page.click('#prefs [data-key="move.0"]');
  await expect(page.locator('#prefs [data-key="move.0"]')).toHaveText('按下新按键…');
  await page.keyboard.press('KeyA');
  await expect(page.locator('#prefs [data-key="move.0"]')).toHaveText('A');
  await expect(page.locator('#prefs [data-key="attack.0"]')).toHaveText('M');
  await page.click('#prefs [data-key="stop.0"]');
  await page.keyboard.press('Digit1');
  await expect(page.locator('#prefs .note')).toContainText('不能使用');
  expect(await stored(page)).toMatchObject({ keys: { 'move.0': 'KeyA', 'attack.0': 'KeyM' } });
  await page.click('#prefs-btn');

  await page.mouse.dblclick(...(await soldierPoints(page))[0]);
  await expect(page.locator('#card [data-order="move"]')).toContainText('A');
  await page.keyboard.press('KeyM');
  await expect(page.locator('body.aim')).toHaveCount(1);
  await page.mouse.click(640, 300);
  const kinds = await ev<string[]>(page, '[...__dbg.sel.units].map((s) => s.order.kind)');
  expect(new Set(kinds)).toEqual(new Set(['attack']));

  await page.reload();
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 120_000 });
  await page.click('#b-start');
  await tab(page, 'keys');
  await expect(page.locator('#prefs [data-key="move.0"]')).toHaveText('A');
  await page.click('#prefs .keys ~ button');
  await expect(page.locator('#prefs [data-key="move.0"]')).toHaveText('M');
  expect(await stored(page)).toMatchObject({ keys: {} });
  expect(errors).toEqual([]);
});

test('graphics presets pin the quality step; health bars for every unit; volumes are stored', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  const level = (): Promise<number[]> => ev(page, '[__dbg.scale.quality.level, __dbg.scale.quality.count]');
  await tab(page, 'gfx');
  await expect.poll(() => picked(page)).toEqual(['自动']);
  await page.click('#prefs [data-pref="gfx:low"]');
  await expect.poll(() => picked(page)).toEqual(['低']);
  const [low, n] = await level();
  expect(low).toBe(n - 1);
  await page.click('#prefs [data-pref="gfx:ultra"]');
  expect((await level())[0]).toBe(0);

  const bars = (): Promise<number> =>
    ev(
      page,
      '__dbg.scene.children.find((m) => m.renderOrder === 10 && m.geometry.attributes.aFill).geometry.instanceCount',
    );
  await tab(page, 'ui');
  await expect(page.locator('#prefs [data-tab="ui"]')).toHaveAttribute('aria-selected', 'true');
  await page.click('#prefs [data-pref="hpBars:always"]');
  await page.click('#prefs [data-pref="lootMin:2"]');
  await expect.poll(() => picked(page)).toEqual(['100%', '1×', '总是显示', '蓝+']);
  await ev(page, '__dbg.setSpeed(1)');
  await expect.poll(bars).toBeGreaterThan(0);
  await page.click('#prefs [data-pref="hpBars:hero"]');
  await expect.poll(bars).toBe(0);

  await tab(page, 'sound');
  await page.locator('#prefs [data-pref="volFx"]').fill('0.3');
  await expect(page.locator('#prefs .vol b').nth(1)).toHaveText('30');
  expect(await stored(page)).toMatchObject({ gfx: 'ultra', hpBars: 'hero', volFx: 0.3 });
  expect(errors).toEqual([]);
});

test('HUD scale zooms the HUD at once; camera speed scales the wheel zoom step', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  const zoom = (): Promise<string> => ev(page, "getComputedStyle(document.getElementById('hud')).zoom");
  /** Zoom ratio of one wheel notch over the battlefield, once the camera eased to it. */
  const notch = async (): Promise<number> => {
    const d0 = await ev<number>(page, '__dbg.CAM.tdist');
    await page.mouse.move(640, 300);
    await page.mouse.wheel(0, 100);
    await expect.poll(() => ev<number>(page, '__dbg.CAM.tdist')).not.toBe(d0);
    return (await ev<number>(page, '__dbg.CAM.tdist')) / d0;
  };
  expect(await zoom()).toBe('1');
  const r1 = await notch();
  await tab(page, 'ui');
  await page.click('#prefs [data-pref="uiScale:1.25"]');
  expect(await zoom()).toBe('1.25');
  await page.click('#prefs [data-pref="camSpeed:2"]');
  await expect.poll(() => picked(page)).toEqual(['125%', '2×', '受伤才显示', '全部']);
  await page.click('#prefs-btn');
  expect(await notch()).toBeCloseTo(r1 ** 2, 3);
  expect(await stored(page)).toMatchObject({ uiScale: 1.25, camSpeed: 2 });
  expect(errors).toEqual([]);
});

test('mouse lock: a battlefield press locks the pointer and shows the drawn cursor; a popover unlocks', async ({
  page,
}) => {
  const errors = await open(page, (s) => page.click(s));
  const state = (): Promise<[string, boolean]> =>
    ev(page, "[String(document.pointerLockElement?.id), document.getElementById('vcursor').hidden]");
  await tab(page, 'ui');
  await page.locator('#prefs [data-pref="lockMouse"]').check(); // scripted browsers start with it off
  await page.click('#prefs-btn');
  await page.mouse.click(640, 300);
  await expect.poll(state).toEqual(['c', false]);
  await expect(page.locator('#vcursor')).toHaveAttribute('style', /translate\(640px, 300px\)/);
  await ev(page, "document.getElementById('prefs').showPopover()");
  await expect.poll(state).toEqual(['undefined', true]);
  expect(await stored(page)).toMatchObject({ lockMouse: true });
  expect(errors).toEqual([]);
});
