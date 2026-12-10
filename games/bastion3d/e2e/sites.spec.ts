// Playwright: construction sites are instanced, so draw calls grow per model kind, not per site.
import { expect, type Page, test } from '@playwright/test';
import { expectPipelines, matchStarted, measureFrame, openGame, watchErrors } from '../../../e2e-utils.ts';
import { classicMap } from './view.ts';

/** Most draw calls one site kind may add: its solid parts, its shell and the shared scaffold poles (per-site copies
 * cost
 *  ~5 calls each before instancing). */
const PER_KIND = 15;

interface SiteDbg {
  placeBuilding(key: string, x: number, z: number, instant: boolean): void;
}

/** Places `n` unfinished `key` sites on a ring of radius `r` around the keep. */
function placeSites(page: Page, key: string, n: number, r: number): Promise<void> {
  return page.evaluate(
    ([key, n, r]) => {
      const D = (window as unknown as { __dbg: SiteDbg }).__dbg;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        D.placeBuilding(key, Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r), false);
      }
    },
    [key, n, r] as const,
  );
}

test.describe('sites', () => {
  test.use({ viewport: { width: 640, height: 400 } });
  test('10 house and 10 tower sites add a few draw calls per kind and compile nothing', async ({ page }) => {
    const errors = await watchErrors(page);
    await classicMap(page);
    await openGame(page, 'bastion3d', '#webgl#perf');
    await page.locator('#b-start').dispatchEvent('click');
    await matchStarted(page);
    const start = await measureFrame(page);
    const noNewPipelines = await expectPipelines(page);
    await placeSites(page, 'house', 10, 11);
    const houses = await measureFrame(page);
    await placeSites(page, 'tower', 10, 17);
    const towers = await measureFrame(page);
    if (process.env.BUDGET_LOG) console.log(`sites: ${start.calls} → ${houses.calls} → ${towers.calls} calls`);
    expect(houses.calls, 'draw calls with 10 house sites').toBeLessThanOrEqual(start.calls + PER_KIND);
    expect(towers.calls, 'draw calls with 10 more tower sites').toBeLessThanOrEqual(start.calls + 2 * PER_KIND);
    // site meshes exist from load: warmUp compiled them
    await noNewPipelines();
    expect(errors).toEqual([]);
  });
});
