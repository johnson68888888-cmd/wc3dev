// Interface review shots on the real GPU (PERF=1): launcher, loading screen, ops console with the wave warning,
// hero, building and item / shop panels and a status tip, per screen size into shots/ui-final/<w>x<h>@<dpr>/.
// UI_SIZES="2048x1080@2,1280x800@1" picks sizes; the default set is this machine's screen and four common ones.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { type Browser, expect, type Page, test } from '@playwright/test';
import { expectRealGPU, matchStarted, nextFrames, openGame, watchErrors } from '../../../e2e-utils.ts';
import { select, stage, waveWarning } from './ui-scenes.ts';
import { classicMap } from './view.ts';

const ROOT = path.join(import.meta.dirname, '..', '..', '..', 'shots', 'ui-final');
const SIZES = (process.env.UI_SIZES ?? '2048x1080@2,1280x800@1,1920x1080@1,2560x1440@1,3840x2160@1').split(',');

const parse = (s: string): { width: number; height: number; dpr: number } => {
  const [w, h, d] = s.split(/[x@]/).map(Number);
  return { width: w, height: h, dpr: d || 1 };
};

async function hover(page: Page, sel: string): Promise<void> {
  const v = page.viewportSize() ?? { width: 0, height: 0 };
  await page.mouse.move(v.width / 2, v.height * 0.8);
  await page.locator(sel).first().hover();
  await page.waitForTimeout(700);
  await nextFrames(page, 4);
}

async function shots(browser: Browser, size: string): Promise<string[]> {
  const { width, height, dpr } = parse(size);
  const out = path.join(ROOT, size.replace('@', '@'));
  mkdirSync(out, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  const shot = (name: string): Promise<Buffer> => page.screenshot({ path: path.join(out, `${name}.png`) });
  const errors = await watchErrors(page);
  await classicMap(page);
  await openGame(page, 'bastion3d');
  await expectRealGPU(page);
  await page.waitForTimeout(600);
  await shot('1-launcher');
  await page.click('#b-start');
  await page.locator('#map-load').waitFor({ state: 'visible' });
  await page.waitForTimeout(700);
  await shot('2-loading');
  await matchStarted(page);
  await stage(page);
  await select(page, '__dbg.SOL.filter((s) => s.alive && !s.def.hero && !s.inside).slice(-12)');
  await waveWarning(page);
  await shot('3-ops-wave');
  await page.locator('#wave-banner').waitFor({ state: 'detached', timeout: 10_000 });
  await select(page, '[__dbg.heroUnit()]');
  await hover(page, '#sel .attr.main');
  await shot('4-hero');
  await select(page, "__dbg.BLD.filter((b) => b.alive && b.def.key === 'tower')", true);
  await hover(page, '#card [data-act="upgrade"], #card button');
  await shot('5-building');
  await select(page, '[__dbg.heroUnit()]');
  await hover(page, '#inv [data-slot="0"]');
  await shot('6-items');
  await select(page, "__dbg.BLD.filter((b) => b.alive && b.def.key === 'shop')", true);
  await hover(page, '#card button:has(.cost)');
  await shot('6-shop');
  await select(page, '[__dbg.heroUnit()]');
  await hover(page, '#sel .st');
  await shot('7-buffs');
  await ctx.close();
  return errors;
}

for (const size of SIZES)
  test(`ui final shots ${size} @perf`, async ({ browser }) => {
    test.setTimeout(600_000);
    expect(await shots(browser, size)).toEqual([]);
  });
