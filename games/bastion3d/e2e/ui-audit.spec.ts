// Click-and-look audit of the interface: on each screen (launcher tabs, launcher settings, top bar, console with
// nothing / soldiers / hero / tower / shop selected, game menu, its settings tabs, message log) every visible control
// is checked for overlap with another, being cut off, text cut off and hover feedback; every chooser (a fieldset,
// nav, tab list or group of aria-pressed / aria-selected buttons) is clicked to see the chosen mark move and look
// chosen; the command card's icons and badges stay inside their own buttons; inset bars end inside their
// box. Findings go to shots/ui-audit/report-<test>.json (CI uploads shots/) with a shot per screen; the checks below
// fail on any of them.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { nextFrames, openGame, watchErrors } from '../../../e2e-utils.ts';
import { add, bars, cardSpacing, choosers, findings, hovers, layout } from './ui-audit.ts';
import { select, stage } from './ui-scenes.ts';
import { targets } from './ui-targets.ts';
import { classicMap, ev, open } from './view.ts';

const OUT = path.join(import.meta.dirname, '..', '..', '..', 'shots', 'ui-audit');

async function audit(page: Page, screen: string, root: string, clicks = true): Promise<void> {
  await nextFrames(page, 3);
  await page.screenshot({ path: path.join(OUT, `${screen}.png`) });
  if (clicks) await choosers(page, screen, root);
  const controls = await layout(page, screen, root);
  if (screen.startsWith('console') || screen === 'top-bar') await targets(page, screen, controls);
  await hovers(page, screen, controls);
  if (await page.locator('#card button').first().isVisible()) await cardSpacing(page, screen);
  await bars(page, screen);
}

const noMotion = (page: Page): Promise<unknown> =>
  page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important }' });

const SETTINGS_TABS = ['gfx', 'ui', 'sound', 'control', 'keys', 'game', 'help', 'rules'];

/** The settings sheet open in #game-menu: each tab (the keys tab's buttons start a rebind: look only). */
async function settingsTabs(page: Page, prefix: string): Promise<void> {
  for (const t of SETTINGS_TABS) {
    await page.click(`#game-menu [data-tab="${t}"]`);
    await audit(page, `${prefix}-${t}`, '#game-menu', t !== 'keys');
  }
}

/** The launcher's tabs and its settings. */
async function launcher(page: Page): Promise<void> {
  for (const t of ['play', 'rules', 'legacy', 'archive', 'guide']) {
    await page.click(`#menu [data-tab="${t}"]`);
    await audit(page, `launcher-${t}`, '#menu');
  }
  await page.click('#b-launcher-settings');
  await settingsTabs(page, 'launcher-settings');
  await page.keyboard.press('Escape');
  await page.click('#menu [data-tab="play"]');
}

/** The top bar: each speed chosen in turn, a hovered speed beside the chosen one, then the bar's controls. */
async function topBar(page: Page): Promise<void> {
  const speed = (s: string) => page.locator('#top .speed').getByRole('button', { name: s, exact: true });
  for (const s of ['暂停', '0.5×', '1×', '2×', '3×']) {
    await speed(s).click();
    await nextFrames(page, 2);
    const on = await page
      .locator('#top .speed [aria-pressed="true"]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label') ?? el.textContent));
    if (on.join() !== s)
      add('top-bar', 'speed', `clicked ${s}: chosen ${on.join()}, speed ${await ev(page, '__dbg.SESSION.speed')}`);
  }
  await speed('1×').click();
  await speed('2×').hover();
  await page.locator('#top .ctl').screenshot({ path: path.join(OUT, 'top-speed-hover.png') });
  await page.mouse.move(2, 400);
  await page.locator('#top .ctl').screenshot({ path: path.join(OUT, 'top-speed.png') });
  await ev(page, '__dbg.setSpeed(0)');
  await audit(page, 'top-bar', '#top', false);
  const callout = page.locator('#hint[data-hint="skillPoints"]');
  if (await callout.isVisible()) {
    const hint = await callout.boundingBox();
    const tabs = await page.locator('.build-tabs').boundingBox();
    if (hint && tabs) expect(hint.x + hint.width).toBeLessThanOrEqual(tabs.x);
  }
}

const PICKS: readonly [string, string, boolean][] = [
  ['none', '[]', false],
  ['group', '__dbg.SOL.filter((s) => s.alive && !s.def.hero && !s.inside).slice(-12)', false],
  ['soldier', "__dbg.SOL.filter((s) => s.alive && s.def.key === 'sniper').slice(0, 1)", false],
  ['hero', '[__dbg.heroUnit()]', false],
  ['cc', "__dbg.BLD.filter((b) => b.alive && b.def.key === 'cc').slice(0, 1)", true],
  ['tower', "__dbg.BLD.filter((b) => b.alive && b.def.key === 'tower')", true],
  ['shop', "__dbg.BLD.filter((b) => b.alive && b.def.key === 'shop')", true],
  ['buildings', "__dbg.BLD.filter((b) => b.alive && (b.def.key === 'tower' || b.def.key === 'shop'))", true],
];

/** The console with each kind of selection, the game menu and its settings, the message log. */
async function inGame(page: Page): Promise<void> {
  const names = new Set<number>();
  for (const [name, pick, bs] of PICKS) {
    await select(page, pick, bs);
    await audit(page, `console-${name}`, '#console', false);
    const title = page.locator('#sel .selc h3');
    if (await title.count()) names.add(Math.round((await title.boundingBox())?.x ?? -1));
    await page.locator('#card').screenshot({ path: path.join(OUT, `card-${name}.png`) });
  }
  expect(names.size, 'the name stays in place as the selection changes').toBe(1);
  await page.click('#top [data-act="menu"]');
  await audit(page, 'menu', '#game-menu', false);
  await page.click('#game-menu [data-act="settings"]');
  await settingsTabs(page, 'settings');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(page.locator('#game-menu[open]')).toHaveCount(0);
  await page.getByRole('button', { name: '消息记录', exact: true }).click();
  await audit(page, 'msg-log', '#top', false);
}

/** Writes the report of test `name` and fails on any finding. */
function report(name: string): void {
  writeFileSync(path.join(OUT, `report-${name}.json`), `${JSON.stringify(findings, null, 1)}\n`);
  const lines = findings.map((f) => `${f.screen} ${f.kind}: ${f.what}`);
  console.log(`ui audit ${name}: ${findings.length} findings\n${lines.join('\n')}`);
  expect(lines).toEqual([]);
}

test.beforeEach(async ({ page }) => {
  test.setTimeout(600_000);
  findings.length = 0;
  mkdirSync(OUT, { recursive: true });
  await page.setViewportSize({ width: 1600, height: 900 });
});

test('ui audit: every launcher screen, every control', async ({ page }) => {
  const errors = await watchErrors(page);
  await classicMap(page);
  await openGame(page, 'bastion3d', '#nodraw');
  await noMotion(page);
  await launcher(page);
  report('launcher');
  expect(errors).toEqual([]);
});

test('ui audit: every screen of a match, every control', async ({ page }) => {
  const errors = await open(page, (startButton) => page.click(startButton));
  await noMotion(page);
  await stage(page);
  await topBar(page);
  await inGame(page);
  report('match');
  expect(errors).toEqual([]);
});
