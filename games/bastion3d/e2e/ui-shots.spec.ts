// Interface shots into shots/ui/<w>x<h>@<dpr>/ (CI uploads shots/): launcher tabs, loading screen, ops console with
// the wave warning, soldier / hero / building / item / shop panels and a status tip. CI: one 1280 × 800 set with
// #nodraw (the DOM is the subject, the canvas stays blank). PERF=1: the real GPU at this machine's screen and four
// common sizes (UI_SIZES="2048x1080@2,1280x800@1" picks them), to compare with docs/ui-style/*.webp. UI_LANG=en: the
// same shots in English, into shots/ui-en/ (docs/notes/i18n.md).
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { type Browser, type BrowserContext, expect, type Page, test } from '@playwright/test';
import { expectRealGPU, matchStarted, nextFrames, openGame, watchErrors } from '../../../e2e-utils.ts';
import { DEFAULT_MAP, MAP_SIZES } from '../src/data/map.ts';
import { DEFAULT_RULES } from '../src/data/rules.ts';
import { select, stage, waveWarning } from './ui-scenes.ts';
import { classicMap, ev } from './view.ts';

const GPU = Boolean(process.env.PERF);
const LANG = process.env.UI_LANG;
const ROOT = path.join(import.meta.dirname, '..', '..', '..', 'shots', LANG ? `ui-${LANG}` : 'ui');
const ALL = '2048x1080@2,1280x800@1,1920x1080@1,2560x1440@1,3840x2160@1';
const SIZES = (process.env.UI_SIZES ?? (GPU ? ALL : '1280x800@1')).split(',');
const TABS = ['play', 'rules', 'legacy', 'archive', 'guide'] as const;

type Shot = (name: string) => Promise<Buffer>;
interface Opened {
  ctx: BrowserContext;
  page: Page;
  shot: Shot;
  errors: string[];
}

const parse = (s: string): { width: number; height: number; dpr: number } => {
  const [w, h, d] = s.split(/[x@]/).map(Number);
  return { width: w, height: h, dpr: d || 1 };
};

/** A fresh page at `size` on the launcher, and its shot function into that size's folder. */
async function openAt(browser: Browser, size: string): Promise<Opened> {
  const { width, height, dpr } = parse(size);
  const out = path.join(ROOT, size);
  mkdirSync(out, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
  if (LANG) await ctx.addInitScript((l) => localStorage.setItem('wc3dev.lang', l), LANG);
  const page = await ctx.newPage();
  const errors = await watchErrors(page);
  await classicMap(page);
  await openGame(page, 'bastion3d', GPU ? '' : '#nodraw');
  if (GPU) await expectRealGPU(page);
  const shot: Shot = (name) =>
    page.screenshot({ path: path.join(out, `${name}.png`), animations: GPU ? 'allow' : 'disabled' });
  return { ctx, page, shot, errors };
}

async function hover(page: Page, sel: string): Promise<void> {
  const v = page.viewportSize() ?? { width: 0, height: 0 };
  await page.mouse.move(v.width / 2, v.height * 0.8);
  await page.locator(sel).first().hover();
  await expect(page.locator('#tip')).toBeVisible();
  await nextFrames(page, 4);
}

/** The hero panel fits: its last stat row is not cut off (#sel scrolls when it overflows). */
async function heroPanelFits(page: Page): Promise<void> {
  const cut = `(() => { const e = document.getElementById('sel'); return e.scrollHeight - e.clientHeight; })()`;
  expect(await ev<number>(page, cut)).toBeLessThanOrEqual(1);
}

async function expectSquare(page: Page, selector: string): Promise<void> {
  const map = page.locator(selector);
  await expect(map).toHaveAttribute('data-n', String(MAP_SIZES[DEFAULT_MAP.size]));
  const { width, height } = await map.evaluate((el) => ({ width: el.clientWidth, height: el.clientHeight }));
  expect(Math.abs(width - height)).toBeLessThan(1);
  await expect(map).toHaveCSS('object-fit', 'contain');
  const colours = await map.evaluate((canvas: HTMLCanvasElement) => {
    const { width, height } = canvas;
    const ctx = canvas.getContext('2d');
    return new Set(new Uint32Array(ctx?.getImageData(0, 0, width, height).data.buffer ?? new ArrayBuffer(0))).size;
  });
  expect(colours).toBeGreaterThan(2);
}

async function studyLabels(page: Page) {
  const misplaced = await page.locator('#tech-page [data-study]').evaluateAll((nodes) =>
    nodes.flatMap((node) => {
      const tile = node.children[0].getBoundingClientRect();
      const label = node.children[1].getBoundingClientRect();
      const offset = Math.abs(tile.left + tile.width / 2 - label.left - label.width / 2);
      return label.top >= tile.bottom && offset < 1 ? [] : [node.textContent];
    }),
  );
  expect(misplaced).toEqual([]);
}

async function panels(page: Page, shot: Shot): Promise<void> {
  await select(page, '__dbg.SOL.filter((s) => s.alive && !s.def.hero && !s.inside).slice(-12)');
  const group = page.locator('#sel .grp header');
  await expect(group).not.toContainText('已选');
  await expect(group.locator('small')).toHaveCount(0);
  await expect(group.locator('.tab .num')).toHaveText(['6', '3', '2', '1']);
  await waveWarning(page);
  await shot('3-ops-wave');
  await page.locator('#wave-banner').waitFor({ state: 'detached', timeout: 10_000 });
  await select(page, "__dbg.SOL.filter((s) => s.alive && s.def.key === 'sniper').slice(0, 1)");
  await shot('4-soldier');
  await select(page, '[__dbg.heroUnit()]');
  await expect(page.locator('#sel .xp')).toHaveCount(1);
  await heroPanelFits(page);
  await expect(page.locator('#technology')).toHaveCSS('pointer-events', 'auto');
  {
    const frame = await page.locator('#console').evaluate((e, part) => {
      const s = getComputedStyle(e, part);
      return [s.pointerEvents, s.animationName, s.content];
    }, '::before');
    expect(frame).toEqual(['none', 'none', '""']);
  }
  await hover(page, '#sel .attr.main');
  await shot('4-hero');
  await select(page, "__dbg.BLD.filter((b) => b.alive && b.def.key === 'tower')", true);
  await hover(page, '#technology');
  await shot('5-tech-entry');
  await page.click('#technology');
  // A visible title can still be covered by the F1 hero dock.
  await page.locator('#tech-page header strong').click({ trial: true, timeout: 5000 });
  await page.locator('#army-tab').click({ trial: true, timeout: 5000 });
  await studyLabels(page);
  await shot('5-tech-army');
  await page.click('#city-tab');
  await studyLabels(page);
  await shot('5-tech-city');
  await page.keyboard.press('Escape');
  await shot('5-building');
  await select(page, '[__dbg.heroUnit()]');
  await hover(page, '#inv [data-slot="0"]');
  await shot('6-items');
  await select(page, "__dbg.BLD.filter((b) => b.alive && b.def.key === 'shop')", true);
  await hover(page, '#card button[data-act="buy"]');
  await shot('6-shop');
  await select(page, '[__dbg.heroUnit()]');
  await hover(page, '#sel .st');
  await shot('7-buffs');
}

for (const size of SIZES) {
  test(`ui shots ${size}: launcher tabs and the loading screen`, async ({ browser }) => {
    const { ctx, page, shot, errors } = await openAt(browser, size);
    await page.waitForTimeout(600);
    await expectSquare(page, '#map-preview');
    for (const tab of TABS) {
      await page.click(`#menu [data-tab="${tab}"]`);
      await shot(`1-launcher-${tab}`);
    }
    const state = { mode: 'new' as const, progress: 56, stage: '正在构建地形', tipSeed: 3, map: DEFAULT_MAP, diff: 1 };
    if (GPU) {
      await page.click('#menu [data-tab="play"]');
      await page.click('#b-start');
    } else await page.evaluate((s) => window.__showLoad?.(s), { ...state, rules: DEFAULT_RULES });
    await expect(page.locator('#map-load')).toBeVisible();
    await expectSquare(page, '.wload-preview');
    await page.waitForTimeout(GPU ? 180 : 700);
    await shot('2-loading');
    await ctx.close();
    expect(errors).toEqual([]);
  });

  test(`ui shots ${size}: ops console and panels`, async ({ browser }) => {
    test.setTimeout(600_000);
    const { ctx, page, shot, errors } = await openAt(browser, size);
    await page.click('#b-start');
    await matchStarted(page);
    // the load's stages, ms after 开始, in the CI log
    console.log('load stages', JSON.stringify(await ev(page, 'window.__loadLog')));
    await stage(page);
    await panels(page, shot);
    await ctx.close();
    expect(errors).toEqual([]);
  });
}
