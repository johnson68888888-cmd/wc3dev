// Model shots on the GPU path: the #units showcase at the RTS distance, every unit and hero close up in idle and the
// heroes in their attack, into shots/ (CI uploads it). `npm run shots` draws every pose from 4 sides on the CPU.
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
const POSES = ['idle', 'aim'] as const;

async function shoot(page: Page, name: string, view: string): Promise<void> {
  await page.evaluate(view);
  await nextFrames(page, 2);
  await page
    .locator('canvas')
    .first()
    .screenshot({ path: path.join(OUT, `${name}.png`) });
}

test('model shots: every unit and hero renders in idle and attack at close and RTS range', async ({ page }) => {
  test.setTimeout(1_200_000); // software GPU on CI: each frame of the full scene takes seconds
  mkdirSync(OUT, { recursive: true });
  const errors = await watchErrors(page);
  await page.setViewportSize({ width: 640, height: 480 });
  // cloud browsers have no WebGPU adapter: the WebGPU renderer on its WebGL 2 backend
  await openGame(page, 'bastion3d', '#webgl#units');
  for (const pose of POSES) {
    await page.evaluate(`__showcase('${pose}', 0, 5.2)`);
    if (pose === 'idle') await shoot(page, 'row-idle-rts', '__view(0, 11.2, 26, 0.2, 0.95, 0.8)');
    for (const [key, x, z] of UNITS) {
      if (!HEROES.has(key) && pose !== 'idle') continue;
      // three-quarter front view at head height
      await shoot(page, `${key}-${pose}-34`, `__view(${x}, ${z}, 3.4, 0.6, 0.12, 1.05)`);
    }
  }
  expect(errors).toEqual([]);
});
