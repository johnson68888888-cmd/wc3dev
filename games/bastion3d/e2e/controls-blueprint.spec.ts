// Blueprint command card, repeated clicks, manual edits, budget recovery and full delegation.
import { expect, type Page, test } from '@playwright/test';
import { ev, frames, open, project } from './view.ts';

const deputy = '__dbg.G.factions.find(f => f.deputy).deputy';
const plans = (page: Page) => ev<number>(page, `${deputy}.plans.length`);
const button = (page: Page, act: string) => page.locator(`#card [data-act="${act}"], .deputy-bar [data-act="${act}"]`);
const level = (page: Page, n: number) => page.locator(`.deputy-bar [data-level="${n}"]`);

test('defence and favourites select the same frost tower and gate', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await ev(page, "__dbg.placeBuilding('barracks',-7,-7,true); void 0");
  await page.keyboard.press('b');
  for (const [tab, first, last] of [
    ['防御', 'Digit6', 'Digit7'],
    ['常用', 'BracketLeft', 'BracketRight'],
  ]) {
    await page.locator('.build-tabs').getByText(tab).click();
    await page.keyboard.press(first);
    expect(await ev(page, '__dbg.place.key')).toBe('frost');
    await page.keyboard.press(last);
    expect(await ev(page, '__dbg.place.key')).toBe('gate');
  }
  expect(errors).toEqual([]);
});

async function burst(page: Page, act: string, times: number) {
  const b = button(page, act);
  await expect(b).toBeVisible();
  const box = await b.boundingBox();
  if (!box) throw Error(act);
  for (let i = 0; i < times; i++) {
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await frames(page);
  }
}

async function setup(page: Page) {
  const errors = await open(page, (s) => page.click(s));
  await ev(page, '__dbg.sel.units.clear(); __dbg.sel.bs.add(__dbg.BLD[0]); void 0');
  await frames(page);
  await expect(level(page, 3)).toHaveAttribute('aria-pressed', 'true');
  await expect(button(page, 'upgrade')).toHaveCount(0);
  await expect(button(page, 'research')).toHaveCount(0);
  await expect(page.locator('#technology')).toBeVisible();
  await level(page, 2).click();
  await button(page, 'deputyOptions').click();
  return errors;
}
test('blueprints use the same tabs without giving a construction order', async ({ page }) => {
  const errors = await setup(page);
  const n = await plans(page);
  await button(page, 'plan').click();
  await page.locator('.build-tabs').getByText('防御').click();
  await page.keyboard.press('Digit1');
  expect(await ev(page, '__dbg.place.key')).toBe('wall');
  await page.locator('.build-tabs').getByText('军事').click();
  expect(await ev(page, '__dbg.place.key')).toBeNull();
  await expect(button(page, 'back')).toHaveAttribute('aria-label', '退出蓝图');
  await page.keyboard.press('Digit2');
  expect(await ev(page, '__dbg.place.key')).toBe('altar');
  await button(page, 'back').click();
  await expect(page.locator('.build-tabs')).toHaveCount(0);
  expect(await plans(page)).toBe(n);
  expect(errors).toEqual([]);
});

test('repeat recommendations then hand the preview to full control', async ({ page }) => {
  const errors = await setup(page);
  await burst(page, 'recommend', 1);
  const n = await plans(page);
  expect(n).toBeGreaterThan(0);
  await burst(page, 'recommend', 6);
  expect(await plans(page)).toBe(n);
  await level(page, 4).click();
  expect(await ev(page, `${deputy}.level`)).toBe(4);
  expect(await plans(page)).toBe(n);
  expect(await ev(page, `${deputy}.reviewing`)).toBe(false);
  await ev(page, 'Object.assign(__dbg.G.wallet.find(w=>w.gold),{gold:243, wood:469}); __dbg.setSpeed(3)');
  await button(page, 'plan').hover();
  await expect.poll(() => plans(page), { timeout: 12000 }).toBeLessThan(n);
  await ev(page, '__dbg.setSpeed(0)');
  await expect(page.locator('#tip')).toContainText(`待建 ${await plans(page)} 项`);
  expect(errors).toEqual([]);
});

test('edit a preview, click confirm repeatedly and cycle deputy settings without shifting the buttons', async ({
  page,
}) => {
  const errors = await setup(page);
  await burst(page, 'recommend', 1);
  const n = await plans(page);
  await burst(page, 'plan', 1);
  const [tower] = await project(page, `[${deputy}.plans[0]].map(p=>[p.x,0,p.z])`);
  await page.mouse.click(...tower, { button: 'right' });
  await frames(page);
  expect(await plans(page)).toBe(n - 1);
  await button(page, 'back').click();
  await button(page, 'deputyOptions').click();
  await burst(page, 'planAccept', 6);
  expect(await ev(page, `${deputy}.on`)).toBe(true);
  expect(await ev(page, `${deputy}.reviewing`)).toBe(false);
  expect(await plans(page)).toBe(n - 1);
  await level(page, 0).click();
  expect(await ev(page, `${deputy}.on`)).toBe(false);
  await level(page, 3).click();
  expect(await ev(page, `${deputy}.on`)).toBe(true);
  await expect(level(page, 3)).toHaveAttribute('aria-pressed', 'true');
  for (const [act, name] of [
    ['deputyKeep', 'keep'],
    ['deputyStyle', 'style'],
    ['privateGold', 'reserve'],
    ['deputyDelay', 'delay'],
  ]) {
    const key = `${deputy}.${name}`;
    const before = await ev(page, key);
    const pick = page.locator(`.deputy-bar [data-act="${act}"][aria-pressed="false"]`);
    await pick.first().click();
    await frames(page);
    expect(await ev(page, key)).not.toEqual(before);
    await pick.last().click();
    await frames(page);
  }
  for (const n of [1, 2, 4, 3]) await level(page, n).click();
  expect(await ev(page, `${deputy}.level`)).toBe(3);
  expect(await plans(page)).toBe(n - 1);
  expect(errors).toEqual([]);
});

test('rapid clicks without waiting for a render do not stack, spend or lose a paused queue', async ({ page }) => {
  const errors = await setup(page);
  const rapid = async (act: string, n: number) => {
    const box = await button(page, act).boundingBox();
    if (!box) throw Error(act);
    for (let i = 0; i < n; i++) await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await frames(page);
  };
  await rapid('recommend', 12);
  const n = await plans(page);
  expect(n).toBeGreaterThan(0);
  expect(await ev(page, `${deputy}.reviewing`)).toBe(true);
  await rapid('planAccept', 12);
  expect(await plans(page)).toBe(n);
  expect(await ev(page, `${deputy}.reviewing`)).toBe(false);
  await level(page, 4).dblclick();
  expect(await ev(page, `${deputy}.level`)).toBe(4);
  // five match seconds exactly: the income pays for the next plan in the sixth
  await ev(
    page,
    `Object.assign(__dbg.G.wallet.find(w=>w.gold),{gold:0,wood:0}); __dbg.setSpeed(0);
    while (__dbg.G.time < 5) __dbg.simStep(1 / __dbg.SIM_HZ);`,
  );
  expect(await plans(page)).toBe(n);
  await ev(page, '__dbg.setSpeed(3)');
  await ev(
    page,
    'Object.assign(__dbg.G.wallet[__dbg.G.factions.findIndex(f=>f.deputy)],{gold:1000,wood:1000}); void 0',
  );
  await expect.poll(() => plans(page)).toBeLessThan(n);
  expect(errors).toEqual([]);
});
test('technology socket, both trees, research and shortcuts', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await page.keyboard.press('F3');
  await expect(page.locator('#army-tab')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#city-tab');
  await page.click('[data-study="beacon"]');
  await page.click('#study-start');
  await expect(page.locator('[data-study="beacon"]')).toHaveAttribute('data-look', 'working');
  await page.click('#army-tab');
  await page.keyboard.press('F3');
  await expect(page.locator('#tech-page')).toHaveCount(0);
  await page.click('#technology');
  await page.keyboard.press('Escape');
  await expect(page.locator('#tech-page')).toHaveCount(0);
  expect(errors).toEqual([]);
});
