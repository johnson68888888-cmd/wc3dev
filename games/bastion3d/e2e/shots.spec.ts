// Model shots on the GPU path: the #units showcase at the RTS distance, every unit and hero close up in idle and the
// heroes in their attack, into shots/ (CI uploads it). The software GPU in CI takes about a minute a frame, so it
// shoots only KEY; PERF=1 (real GPU) shoots them all. `npm run shots` draws every pose from 4 sides on the CPU.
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
/** The shots CI takes (name: key-pose); the full set exceeded its 20-minute limit. */
const KEY = new Set(['row-idle-rts', 'hero-idle', 'lichking-idle', 'lichking-aim']);
const wanted = (name: string): boolean => !!process.env.PERF || KEY.has(name);
/** Small frames for the software GPU in CI, sharp ones on a real GPU (PERF=1). */
const SIZE = process.env.PERF ? { width: 1600, height: 1200 } : { width: 640, height: 480 };
/** Knight close-ups (real GPU): name, distance, yaw, pitch, look-at height. The knight stands about 2.3 m tall. */
const CLOSE = [
  ['close-front', 3, 0.12, 0.06, 1.75],
  ['close-34', 3, 0.7, 0.06, 1.75],
  ['close-back', 3, Math.PI + 0.5, 0.08, 1.75],
  ['head-front', 1.6, 0.12, 0.04, 2.1],
  ['head-34', 1.6, 0.75, 0.04, 2.1],
  ['head-back', 1.7, Math.PI + 0.5, 0.06, 2.1],
] as const;
/** Swing phases to hold (s after the hit; 0.75+ is the next wind-up), shot whole from the front 3/4 and the side. */
const SWING = [0.75, 0.9, 1.05, 0.04, 0.1, 0.18, 0.32, 0.5] as const;

async function shoot(page: Page, name: string, view: string): Promise<void> {
  await page.evaluate(view);
  await nextFrames(page, 2);
  // page.screenshot clipped to the canvas: locator.screenshot first waits for the element to hold still over
  // consecutive frames, which software frames of seconds each never satisfy
  const clip = await page.locator('canvas').first().boundingBox();
  await page.screenshot({ path: path.join(OUT, `${name}.png`), clip: clip ?? undefined });
}

/** Real GPU only (a software frame takes seconds): the frost knight alone, chest and head up close in idle, then
 *  its swing held step by step. */
async function knightShots(page: Page, x: number, z: number): Promise<void> {
  await page.evaluate(`__showcase('idle', 0, 5.2); __hold(null, 'lichking')`);
  for (const [name, d, yaw, pitch, y] of CLOSE)
    await shoot(page, `lichking-${name}`, `__view(${x}, ${z}, ${d}, ${yaw}, ${pitch}, ${y})`);
  await page.evaluate(`__showcase('aim', 0, 5.2)`);
  for (const [side, yaw] of [
    ['34', 0.7],
    ['side', -1.45],
  ] as const)
    for (const t of SWING) {
      await page.evaluate(`__hold(${t}, 'lichking')`);
      await shoot(page, `lichking-swing-${side}-${t}`, `__view(${x}, ${z}, 6.2, ${yaw}, 0.12, 1.4)`);
    }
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
    if (pose === 'idle' && wanted('row-idle-rts'))
      await shoot(page, 'row-idle-rts', '__view(0, 11.2, 26, 0.2, 0.95, 0.8)');
    for (const [key, x, z] of UNITS) {
      if ((!HEROES.has(key) && pose !== 'idle') || !wanted(`${key}-${pose}`)) continue;
      // three-quarter front view at head height
      await shoot(page, `${key}-${pose}-34`, `__view(${x}, ${z}, 3.4, 0.6, 0.12, 1.05)`);
    }
  }
  if (process.env.PERF) await knightShots(page, 1.4, 11.1);
  expect(errors).toEqual([]);
});
