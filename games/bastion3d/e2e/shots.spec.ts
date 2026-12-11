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
/** Small frames for the software GPU in CI, sharp ones on a real GPU (PERF=1). */
const SIZE = process.env.PERF ? { width: 1600, height: 1200 } : { width: 640, height: 480 };
const CLOSE = [
  ['front', 0],
  ['34', 0.6],
  ['back', Math.PI],
] as const;

async function shoot(page: Page, name: string, view: string): Promise<void> {
  await page.evaluate(view);
  await nextFrames(page, 2);
  // page.screenshot clipped to the canvas: locator.screenshot first waits for the element to hold still over
  // consecutive frames, which software frames of seconds each never satisfy
  const clip = await page.locator('canvas').first().boundingBox();
  await page.screenshot({ path: path.join(OUT, `${name}.png`), clip: clip ?? undefined });
}

/** Real GPU only (a software frame takes seconds): the frost knight's armour up close, front / 3/4 / back. */
async function closeUps(page: Page, name: string, x: number, z: number): Promise<void> {
  for (const [side, yaw] of CLOSE)
    await shoot(page, `${name}-close-${side}`, `__view(${x}, ${z}, 1.9, ${yaw}, 0.1, 1.45)`);
}

test('model shots: every unit and hero renders in idle and attack at close and RTS range', async ({ page }) => {
  test.setTimeout(1_200_000); // software GPU on CI: each frame of the full scene takes seconds
  mkdirSync(OUT, { recursive: true });
  const errors = await watchErrors(page);
  await page.setViewportSize(SIZE);
  // cloud browsers have no WebGPU adapter: the WebGPU renderer on its WebGL 2 backend; PERF=1 (real GPU): WebGPU
  await openGame(page, 'bastion3d', process.env.PERF ? '#units' : '#webgl#units');
  for (const pose of POSES) {
    await page.evaluate(`__showcase('${pose}', 0, 5.2)`);
    if (pose === 'idle') await shoot(page, 'row-idle-rts', '__view(0, 11.2, 26, 0.2, 0.95, 0.8)');
    for (const [key, x, z] of UNITS) {
      if (!HEROES.has(key) && pose !== 'idle') continue;
      // three-quarter front view at head height
      await shoot(page, `${key}-${pose}-34`, `__view(${x}, ${z}, 3.4, 0.6, 0.12, 1.05)`);
      if (process.env.PERF && key === 'lichking') await closeUps(page, `${key}-${pose}`, x, z);
    }
  }
  expect(errors).toEqual([]);
});
