// Model shots: every unit and hero of the #units showcase rendered at a fixed camera in idle, walk and attack poses
// (close-ups and the RTS distance) into shots/ (CI uploads it): model changes are compared by eye before merging.
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, type Page, test } from '@playwright/test';
import { nextFrames, openGame, watchErrors } from '../../../e2e-utils.ts';

const OUT = path.join(import.meta.dirname, '..', '..', '..', 'shots');
/** Showcase slots (gallery.ts `startShowcase`): key, x, z. */
const UNITS = [
  ['ranger', -5.6, 11.4],
  ['sniper', -4.2, 11.4],
  ['hero', -2.8, 11.1],
  ['iron', -1.4, 11.1],
  ['blademaster', 0, 11.1],
  ['lichking', 1.4, 11.1],
  ['ghoul', 2.8, 11.4],
  ['guardsman', 4.2, 11.4],
  ['firebearer', 5.6, 11.4],
] as const;
const HEROES = new Set(['hero', 'iron', 'blademaster', 'lichking', 'ghoul']);
const POSES = ['idle', 'walk', 'aim'] as const;

async function shoot(page: Page, name: string, view: string): Promise<void> {
  await page.evaluate(view);
  await nextFrames(page, 3);
  await page
    .locator('canvas')
    .first()
    .screenshot({ path: path.join(OUT, `${name}.png`) });
}

test('model shots: every unit and hero renders in idle, walk and attack at close and RTS range', async ({ page }) => {
  mkdirSync(OUT, { recursive: true });
  const errors = await watchErrors(page);
  await page.setViewportSize({ width: 960, height: 720 });
  // cloud browsers have no WebGPU adapter: the WebGPU renderer on its WebGL 2 backend
  await openGame(page, 'bastion3d', '#webgl#units');
  for (const pose of POSES) {
    await page.evaluate(`__showcase('${pose}', 0, 5.2)`);
    await shoot(page, `row-${pose}-rts`, '__view(0, 11.2, 26, 0.2, 0.95, 0.8)');
    for (const [key, x, z] of UNITS) {
      if (!HEROES.has(key) && pose !== 'idle') continue;
      // three-quarter front view at head height and a straight side view
      await shoot(page, `${key}-${pose}-34`, `__view(${x}, ${z}, 3.4, 0.6, 0.12, 1.05)`);
      if (HEROES.has(key)) await shoot(page, `${key}-${pose}-side`, `__view(${x}, ${z}, 3.4, 1.5708, 0.1, 1.05)`);
    }
  }
  expect(errors).toEqual([]);
});
