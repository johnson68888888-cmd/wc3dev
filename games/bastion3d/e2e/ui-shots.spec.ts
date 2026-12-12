// Interface shots into shots/ui/ (CI uploads shots/): the launcher's tabs, the loading screen, a soldier's and a
// hero's selection panel. #nodraw: the DOM is the subject, the canvas stays blank.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { openGame } from '../../../e2e-utils.ts';
import { DEFAULT_MAP } from '../src/data/map.ts';
import { DEFAULT_RULES } from '../src/data/rules.ts';
import { classicMap, ev, frames, open, project } from './view.ts';

const OUT = path.join(import.meta.dirname, '..', '..', '..', 'shots', 'ui');
const SIZES = { desk: { width: 1280, height: 800 }, phone: { width: 844, height: 390 } } as const;
const TABS = ['play', 'rules', 'legacy', 'archive', 'guide'] as const;

const shot = (page: Page, name: string): Promise<Buffer> =>
  page.screenshot({ path: path.join(OUT, `${name}.png`), animations: 'disabled' });

for (const [size, view] of Object.entries(SIZES))
  test(`ui shots (${size}): launcher tabs and the loading screen`, async ({ page }) => {
    mkdirSync(OUT, { recursive: true });
    await page.setViewportSize(view);
    await classicMap(page);
    await openGame(page, 'bastion3d', '#nodraw');
    for (const tab of TABS) {
      await page.click(`#menu [data-tab="${tab}"]`);
      await shot(page, `${size}-launcher-${tab}`);
    }
    const state = { mode: 'new' as const, progress: 56, stage: '正在构建地形', tipSeed: 3, map: DEFAULT_MAP, diff: 1 };
    await page.evaluate((s) => window.__showLoad?.(s), { ...state, rules: DEFAULT_RULES });
    await expect(page.locator('#map-load')).toBeVisible();
    await shot(page, `${size}-loading`);
  });

/** Selects the first soldier of `key` by clicking it. */
async function pick(page: Page, key: string): Promise<void> {
  const [p] = await project(page, `__dbg.SOL.filter((s) => s.def.key === '${key}').map((s) => [s.x, 1, s.z])`);
  await page.mouse.click(...p);
  await frames(page);
}

test('ui shots: soldier and hero selection panels', async ({ page }) => {
  mkdirSync(OUT, { recursive: true });
  await page.setViewportSize(SIZES.desk);
  await open(page, (s) => page.click(s));
  // the load's stages, ms after 开始 (no GPU: map, world and HUD work only), in the CI log
  console.log('load stages', JSON.stringify(await ev(page, 'window.__loadLog')));
  await ev(page, `{ const d = __dbg; d.heroSpawned(d.uSpawn('hero', 3, 6)); d.uSpawn('sniper', -3, 6); }`);
  await frames(page);
  await pick(page, 'sniper');
  await expect(page.locator('#sel')).toBeVisible();
  await shot(page, 'desk-panel-soldier');
  await pick(page, 'hero');
  await expect(page.locator('#sel .xp')).toHaveCount(1);
  // the hero panel fits at 1280 x 800: its last stat row is not cut off (#sel scrolls when it overflows)
  const cut = `(() => { const e = document.getElementById('sel'); return e.scrollHeight - e.clientHeight; })()`;
  expect(await ev<number>(page, cut)).toBeLessThanOrEqual(1);
  await shot(page, 'desk-panel-hero');
});
