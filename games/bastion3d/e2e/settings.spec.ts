// Playwright: unified 菜单 → 设置 sheet: rebinding a key (swap, card label, the new key orders, kept after a reload),
// graphics presets, health bars, volumes, choices shown as selected at once, HUD scale and camera speed, mouse lock
// with the drawn cursor.
import { expect, type Page, test } from '@playwright/test';
import { matchStarted } from '../../../e2e-utils.ts';
import { ev, open, soldierPoints } from './view.ts';

const tab = async (page: Page, name: string): Promise<void> => {
  if (!(await page.locator('#game-menu[open] .prefs').isVisible())) {
    if (!(await page.locator('#game-menu[open]').isVisible())) await page.click('#top [data-act="menu"]');
    await page.click('#game-menu [data-act="settings"]');
  }
  await page.click(`#game-menu [data-tab="${name}"]`);
};
const closeMenu = async (page: Page): Promise<void> => {
  if (await page.locator('#game-menu [data-act="back"]').isVisible()) {
    await page.click('#game-menu [data-act="back"]');
  }
  if (await page.locator('#game-menu [data-act="resume"]').isVisible()) {
    await page.click('#game-menu [data-act="resume"]');
  }
};
/** The choice row's pressed button text (one per row), so a pick shows as selected at once. */
const picked = (page: Page): Promise<string[]> =>
  page.locator('#game-menu .pick [aria-pressed="true"]').evaluateAll((b) => b.map((e) => e.textContent ?? ''));
const stored = async (page: Page): Promise<Record<string, unknown>> =>
  JSON.parse((await ev<string>(page, "localStorage.getItem('bastion3d.prefs')")) ?? '{}');

test('keys: rebinding swaps, relabels the card and orders with the new key; kept after a reload', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await tab(page, 'keys');
  await page.click('#game-menu [data-key="move.0"]');
  await expect(page.locator('#game-menu [data-key="move.0"]')).toHaveText('按下新按键…');
  await page.keyboard.press('KeyA');
  await expect(page.locator('#game-menu [data-key="move.0"]')).toHaveText('A');
  await expect(page.locator('#game-menu [data-key="attack.0"]')).toHaveText('M');
  await page.click('#game-menu [data-key="stop.0"]');
  await page.keyboard.press('Digit1');
  await expect(page.locator('#game-menu .note')).toContainText('不能使用');
  expect(await stored(page)).toMatchObject({ keys: { 'move.0': 'KeyA', 'attack.0': 'KeyM' } });
  await closeMenu(page);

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
  await matchStarted(page);
  await tab(page, 'keys');
  await expect(page.locator('#game-menu [data-key="move.0"]')).toHaveText('A');
  await page.click('#game-menu .keys ~ button');
  await expect(page.locator('#game-menu [data-key="move.0"]')).toHaveText('M');
  expect(await stored(page)).toMatchObject({ keys: {} });
  expect(errors).toEqual([]);
});

test('graphics presets pin the quality step; health bars for every unit; volumes are stored', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  const level = (): Promise<number[]> => ev(page, '[__dbg.scale.quality.level, __dbg.scale.quality.count]');
  await tab(page, 'gfx');
  await expect.poll(() => picked(page)).toEqual(['自动', '多', '受伤才显示', '关闭', '全部', '关闭']);
  await page.click('#game-menu [data-pref="pickupSalvage:0"]');
  expect(await stored(page)).toMatchObject({ pickupSalvage: 0 });
  expect(await ev(page, '__dbg.G.loot.auto')).toBe(0);
  await page.click('#game-menu [data-pref="gfx:low"]');
  await expect.poll(() => picked(page)).toEqual(['低', '多', '受伤才显示', '关闭', '全部', '白装']);
  const [low, n] = await level();
  expect(low).toBe(n - 1);
  await page.click('#game-menu [data-pref="gfx:ultra"]');
  expect((await level())[0]).toBe(0);

  const bars = (): Promise<number> =>
    ev(
      page,
      '__dbg.scene.children.find((m) => m.renderOrder === 10 && m.geometry.attributes.aFill).geometry.instanceCount',
    );
  await page.click('#game-menu [data-pref="hpBars:always"]');
  await page.click('#game-menu [data-pref="lootMin:2"]');
  await expect.poll(() => picked(page)).toEqual(['极致', '多', '总是显示', '关闭', '蓝+', '白装']);
  await ev(page, '__dbg.setSpeed(1)');
  await expect.poll(bars).toBeGreaterThan(0);
  await page.click('#game-menu [data-pref="hpBars:hero"]');
  await expect.poll(bars).toBe(0);

  await tab(page, 'sound');
  await expect(page.locator('#game-menu [data-tab="sound"]')).toHaveAttribute('aria-selected', 'true');
  await page.locator('#game-menu [data-pref="volFx"]').fill('0.3');
  await expect(page.locator('#game-menu .vol b').nth(1)).toHaveText('30');
  expect(await stored(page)).toMatchObject({ gfx: 'ultra', hpBars: 'hero', volFx: 0.3 });
  expect(errors).toEqual([]);
});

test('Ultra keeps painted zombies across zoom and live preset changes at the same detail level', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(page, 'for(let i=0;i<9;i++) __dbg.zSpawn(i%3,i-4,6,true)');
  const counts = () =>
    ev<number[]>(
      page,
      `(()=>{
    let painted=0, proxies=0;
    __dbg.scene.traverseVisible(m=>{
      const g=m.geometry;
      if(m.layers.mask!==1 || !g?.hasAttribute('aBlend')) return;
      if(g.hasAttribute('skinWeight')) painted+=g.instanceCount;
      else proxies+=g.instanceCount;
    });
    return [painted,proxies];
  })()`,
    );
  await tab(page, 'gfx');
  await ev(page, '__dbg.CAM.dist=__dbg.CAM.tdist=65');
  await page.click('#game-menu [data-pref="gfx:high"]');
  await expect.poll(async () => (await counts())[1]).toBeGreaterThanOrEqual(9);
  await page.click('#game-menu [data-pref="gfx:ultra"]');
  for (const distance of [65, 16, 65]) {
    await ev(page, `__dbg.CAM.dist=__dbg.CAM.tdist=${distance}`);
    await page.evaluate(
      () => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
    );
    const [painted, proxies] = await counts();
    expect(painted).toBeGreaterThanOrEqual(9);
    expect(proxies).toBe(0);
  }
  await page.click('#game-menu [data-pref="gfx:high"]');
  await expect.poll(async () => (await counts())[1]).toBeGreaterThanOrEqual(9);
  expect(errors).toEqual([]);
});

test('camera heights preview, limit wheel and bookmarks, survive reload and reset together', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  const distance = (): Promise<number> => ev(page, '__dbg.CAM.tdist');
  const max = page.locator('#game-menu [data-pref="camMax"]');
  const start = page.locator('#game-menu [data-pref="camDefault"]');
  await tab(page, 'ui');
  await max.fill('170');
  await start.fill('150');
  await expect.poll(distance).toBe(150);
  await closeMenu(page);
  await page.keyboard.press('Shift+F5');
  await tab(page, 'ui');
  await max.fill('72');
  await expect(start).toHaveValue('72');
  await expect.poll(distance).toBe(72);
  await start.fill('55');
  await closeMenu(page);
  await page.keyboard.press('F5');
  await expect.poll(distance).toBe(72);
  await page.mouse.move(640, 300);
  await page.mouse.wheel(0, -100);
  await expect.poll(distance).toBeLessThan(72);
  await page.mouse.wheel(0, 500);
  await expect.poll(distance).toBe(72);
  await page.reload();
  await page.click('#b-start');
  await matchStarted(page);
  expect(await distance()).toBe(55);
  await tab(page, 'ui');
  await expect(max).toHaveValue('72');
  await page.click('#game-menu [data-act="reset-camera"]');
  expect(await stored(page)).toMatchObject({ camDefault: 42, camMax: 130 });
  await expect.poll(distance).toBe(42);
  expect(errors).toEqual([]);
});

test('HUD scale multiplies the height zoom; camera speed scales the wheel zoom step', async ({ page }) => {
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
  // desktop windows scale the HUD to their height (hud/ui-zoom.ts); the pref multiplies that
  const z1 = Number(await zoom());
  expect(z1).toBeCloseTo(Math.max(0.55, (await ev<number>(page, 'innerHeight')) / 1080), 3);
  const r1 = await notch();
  await tab(page, 'ui');
  await page.click('#game-menu [data-pref="uiScale:1.25"]');
  expect(Number(await zoom())).toBeCloseTo(z1 * 1.25, 3);
  await page.click('#game-menu [data-pref="camSpeed:2"]');
  await page.click('#game-menu [data-pref="mouseSens:1.5"]');
  await expect.poll(() => picked(page)).toEqual(['125%', '2×', '1.5×']);
  await closeMenu(page);
  expect(await notch()).toBeCloseTo(r1 ** 2, 3);
  expect(await stored(page)).toMatchObject({ uiScale: 1.25, camSpeed: 2, mouseSens: 1.5 });
  expect(errors).toEqual([]);
});

test('mouse lock: a battlefield press locks the pointer and shows the drawn cursor; opening the menu unlocks', async ({
  page,
}) => {
  const errors = await open(page, (s) => page.click(s));
  const state = (): Promise<[string, boolean]> =>
    ev(page, "[String(document.pointerLockElement?.id), document.getElementById('vcursor').hidden]");
  await tab(page, 'ui');
  await page.locator('#game-menu [data-pref="lockMouse"]').check(); // scripted browsers start with it off
  await closeMenu(page);
  await page.mouse.click(640, 300);
  await expect.poll(state).toEqual(['c', false]);
  await expect(page.locator('#vcursor')).toHaveAttribute('style', /translate\(640px, 300px\)/);
  // locked, real presses land on the canvas and the game forwards them as DOM clicks (unit-tested in packages/input):
  // send that click, as an actionability-checked page.click would wait forever on the canvas taking the press
  await page.locator('#top [data-act="menu"]').dispatchEvent('click');
  await expect.poll(state).toEqual(['undefined', true]);
  expect(await stored(page)).toMatchObject({ lockMouse: true });
  expect(errors).toEqual([]);
});
