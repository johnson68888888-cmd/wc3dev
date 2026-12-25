// The launcher and its sheets as a player uses them: every page fits at three window sizes, the seed field and its
// buttons, what is remembered, the keyboard, and resetting a settings page.
import { expect, type Page, test } from '@playwright/test';
import { matchStarted, nextFrames, openGame, watchErrors } from '../../../e2e-utils.ts';
import { findings, layout } from './ui-audit.ts';
import { ev, open, putLegacy } from './view.ts';

const SIZES = [
  [1920, 1080],
  [2560, 1440],
  [1366, 768],
] as const;
/** Smallest control height in layout px (1080 px tall window). */
const MIN_HIT = 26;

const prefs = async (page: Page): Promise<Record<string, unknown>> =>
  JSON.parse((await ev<string>(page, "localStorage.getItem('bastion3d.prefs')")) ?? '{}');
const map = (page: Page, key: string) => page.locator(`#menu [data-map="${key}"]`);
const chosen = 'aria-pressed';

/** Pages that would need scrolling, and controls too low to hit. */
function misfits(root: string, minHit: number): string[] {
  const zoom = innerHeight / 1080;
  const scrolled = [...document.querySelectorAll(`${root} :is(.lbody, .pane, .sheet-body)`)]
    .filter((e) => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)
    .map((e) => `${e.className} scrolls: ${e.scrollHeight} in ${e.clientHeight}`);
  const low = [...document.querySelectorAll<HTMLElement>(`${root} :is(button, input)`)]
    .filter((e) => e.checkVisibility() && e.offsetWidth > 1 && !e.classList.contains('link-btn'))
    .filter((e) => e.getBoundingClientRect().height < minHit * zoom - 1)
    .map((e) => `${e.id || e.className} 「${e.textContent}」 is ${Math.round(e.offsetHeight)} px high`);
  return [...scrolled, ...low];
}

async function fits(page: Page, screen: string, root: string): Promise<void> {
  await nextFrames(page, 2);
  await layout(page, screen, root);
  expect(await page.evaluate(([r, h]) => window.__misfits(r, h), [root, MIN_HIT] as const), screen).toEqual([]);
}

declare global {
  interface Window {
    __misfits: typeof misfits;
  }
}

for (const lang of ['zh', 'en'])
  test(`every page and sheet fits, nothing overlaps, at three sizes (${lang})`, async ({ page }) => {
    const errors = await watchErrors(page);
    findings.length = 0;
    await page.addInitScript(
      `window.__misfits = ${misfits.toString()}; localStorage.setItem('wc3dev.lang', '${lang}')`,
    );
    await openGame(page, 'bastion3d', '#nodraw');
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height });
      for (const pick of ['#b-custom', '[data-preset="endless_plains"]']) {
        await page.click(pick);
        await fits(page, `${width} ${pick}`, '#menu');
      }
      await page.click('[data-diff="2.5"]');
      for (const tab of ['rules', 'legacy', 'archive', 'guide', 'play']) {
        await page.click(`#menu [data-tab="${tab}"]`);
        await fits(page, `${width} ${tab}`, '#menu');
      }
      await page.click('#b-launcher-settings');
      for (const tab of ['gfx', 'ui', 'sound', 'control', 'keys', 'game', 'help', 'rules']) {
        await page.click(`#game-menu [data-tab="${tab}"]`);
        await fits(page, `${width} settings ${tab}`, '#game-menu');
      }
      await page.keyboard.press('Escape');
      await page.click('#b-saves');
      await fits(page, `${width} saves`, '#game-menu');
      await page.click('#game-menu [data-act="back"]');
    }
    expect(findings.map((f) => `${f.screen} ${f.kind}: ${f.what}`)).toEqual([]);
    expect(errors).toEqual([]);
  });

test('a long record fits too: every trial open, a full vault', async ({ page }) => {
  const errors = await watchErrors(page);
  findings.length = 0;
  await page.addInitScript(`window.__misfits = ${misfits.toString()}`);
  await openGame(page, 'bastion3d', '#nodraw');
  const aff = [
    { k: 'dmg' as const, v: 9 },
    { k: 'rate' as const, v: 0.08 },
    { k: 'crit' as const, v: 0.05 },
  ];
  await putLegacy(page, { trial: 10, shards: 9999, vault: [2, 3, 4].map((q) => ({ base: 'bow', q, lv: 12, aff })) });
  await expect(page.locator('#menu [data-trial]')).toHaveCount(11);
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    for (const tab of ['legacy', 'play']) {
      await page.click(`#menu [data-tab="${tab}"]`);
      await fits(page, `${width} ${tab}, long record`, '#menu');
    }
  }
  expect(findings.map((f) => `${f.screen} ${f.kind}: ${f.what}`)).toEqual([]);
  expect(errors).toEqual([]);
});

test('seed: typed, pasted, rolled, stepped back and copied; the preview follows', async ({ page, context }) => {
  const errors = await watchErrors(page);
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await openGame(page, 'bastion3d', '#nodraw');
  const seed = page.locator('#map-seed');
  const preview = page.locator('#map-preview');
  const picture = (): Promise<string> => preview.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  await expect(preview).toHaveAttribute('data-n', '256', { timeout: 60_000 });
  await expect(page.locator('#b-seed-back')).toHaveAttribute('aria-disabled', 'true');
  const first = await picture();
  await seed.click();
  await page.keyboard.type('77');
  await expect.poll(picture).not.toBe(first);
  // text around the digits is dropped, and a number past the range stops at its end
  await page.evaluate(() => navigator.clipboard.writeText('种子 #4219'));
  await seed.click();
  await page.keyboard.press('Control+V');
  await expect(seed).toHaveValue('4219');
  await seed.fill('9999999999');
  await seed.blur();
  await expect(seed).toHaveValue(String(2 ** 31 - 1));
  // an emptied field keeps the seed in effect
  await seed.fill('4219');
  await seed.fill('');
  await seed.press('Enter');
  await expect(seed).toHaveValue('4219');
  await expect(page.locator('#menu')).toHaveAttribute('open', '');
  await page.click('#b-roll');
  await expect(seed).not.toHaveValue('4219');
  await page.click('#b-seed-back');
  await expect(seed).toHaveValue('4219');
  await page.click('#b-seed-copy');
  await expect(page.locator('#b-seed-copy')).toHaveText('已复制');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('4219');
  // weather and fog show on the preview without laying the map out again
  await map(page, 'weather:fog').click();
  await expect(page.locator('.map-board .front-pins')).toHaveAttribute('data-weather', 'fog');
  expect(errors).toEqual([]);
});

test('choices are remembered: a custom map survives a campaign map and a reload', async ({ page }) => {
  const errors = await watchErrors(page);
  await openGame(page, 'bastion3d', '#nodraw');
  await page.fill('#map-seed', '31');
  await map(page, 'relief:ridge').click();
  await page.click('[data-preset="iron_canyon"]');
  await expect(page.locator('#map-seed')).toHaveCount(0);
  await expect(page.locator('#map-setup')).toContainText('铁血峡谷');
  await map(page, 'start:1').click();
  await expect(page.locator('[data-base="1"]')).toHaveAttribute(chosen, 'true');
  await page.click('[data-diff="1.5"]');
  await page.click('#menu [data-tab="rules"]');
  await page.click('[data-rule="lootRate:2"]');
  await expect(page.locator('#menu .opt-name[data-changed]')).toHaveText(['装备掉率']);
  await page.reload();
  await expect(page.locator('#map-setup')).toContainText('困难');
  await expect(page.locator('#map-setup')).toContainText('定制 1 项');
  await expect(map(page, 'start:1')).toHaveAttribute(chosen, 'true');
  await page.click('#b-custom');
  await expect(page.locator('#map-seed')).toHaveValue('31');
  await expect(map(page, 'relief:ridge')).toHaveAttribute(chosen, 'true');
  await page.click('#b-open-rules');
  await page.click('#b-rules-reset');
  await expect(page.locator('#b-rules-reset')).toHaveAttribute('aria-disabled', 'true');
  await expect(page.locator('#menu .opt-name[data-changed]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('launcher keys: digits open pages, Esc goes back, Enter presses a focused button or starts', async ({ page }) => {
  const errors = await watchErrors(page);
  await openGame(page, 'bastion3d', '#nodraw');
  const tab = (key: string) => page.locator(`#menu [data-tab="${key}"]`);
  // the page listens for keys once its first render has settled
  await expect(async () => {
    await page.keyboard.press('4');
    await expect(tab('archive')).toHaveAttribute(chosen, 'true', { timeout: 500 });
  }).toPass();
  for (const book of ['siege', 'mutations', 'calamities', 'gear']) {
    await page.click(`[data-lore="${book}"]`);
    await expect(page.locator(`[data-lore="${book}"]`)).toHaveAttribute(chosen, 'true');
  }
  await page.keyboard.press('Escape');
  await expect(tab('play')).toHaveAttribute(chosen, 'true');
  await page.click('[data-map="size:medium"]');
  await page.focus('[data-diff="1"]');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-diff="1.5"]')).toHaveAttribute(chosen, 'true');
  await expect(page.locator('#menu')).toHaveAttribute('open', '');
  // the mouse left the focus on a tile: Enter still starts
  await page.click('[data-map="size:small"]');
  await page.keyboard.press('Enter');
  await matchStarted(page);
  expect(await ev(page, '[__dbg.G.map.size, __dbg.G.diff]')).toEqual(['small', 1.5]);
  expect(errors).toEqual([]);
});

test('settings: a changed row is marked; the page reset asks once, then resets that page only', async ({ page }) => {
  const errors = await watchErrors(page);
  await openGame(page, 'bastion3d', '#nodraw');
  const sheet = page.locator('#game-menu');
  const reset = sheet.locator('[data-act="reset-page"]');
  await page.click('#b-launcher-settings');
  await expect(reset).toHaveAttribute('aria-disabled', 'true');
  await sheet.locator('[data-pref="shake"]').click();
  await sheet.locator('[data-pref="gfx:high"]').click();
  await expect(sheet.locator('.set-name[data-changed]')).toHaveText(['画质', '镜头震动']);
  await sheet.locator('[data-tab="sound"]').click();
  await sheet.locator('[data-pref="volMusic"]').fill('0.4');
  await sheet.locator('[data-tab="gfx"]').click();
  await reset.click();
  await expect(reset).toHaveText('确认恢复 2 项');
  // moving away takes the question back
  await sheet.locator('h2').hover();
  await expect(reset).toHaveText('恢复本页默认 (2)');
  await reset.click();
  await reset.click();
  await expect(sheet.locator('.set-name[data-changed]')).toHaveCount(0);
  expect(await prefs(page)).toMatchObject({ gfx: 'auto', shake: true, volMusic: 0.4 });
  // the sheet opens again on the page it was left on
  await sheet.locator('[data-tab="control"]').click();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await page.click('#b-launcher-settings');
  await expect(sheet.locator('[data-tab="control"]')).toHaveAttribute('aria-selected', 'true');
  expect(errors).toEqual([]);
});

test('leaving a match can save first; the launcher then offers to continue it', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await page.click('#top [data-act="menu"]');
  await page.click('#game-menu [data-act="quit"]');
  await page.click('#game-menu [data-act="save-first"]');
  await expect(page.locator('#menu')).toHaveAttribute('open', '');
  await expect(page.locator('#b-load')).toBeVisible();
  await page.click('#b-saves');
  await expect(page.locator('#game-menu [data-slot="0"] em')).toHaveText('最新');
  await page.click('#game-menu [data-slot="0"] [data-act="delete"]');
  await page.click('#game-menu [data-act="yes"]');
  await expect(page.locator('#b-load')).toBeHidden();
  expect(errors).toEqual([]);
});
