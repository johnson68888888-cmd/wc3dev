// Opening the launcher, starting a match on the held clock and aiming the camera, for the shot scenes.
import type { Page } from '@playwright/test';
import { matchStarted, openGame } from '../../../e2e-utils.ts';
import { holdClock, stepFrames } from '../../../scripts/page-clock.ts';
import { HINTS } from '../src/data/hints.ts';
import { DEFAULT_MAP, type MapSpec } from '../src/data/map.ts';
import { ev } from './view.ts';

/** Frames for the camera, HUD refresh, shadows and fades to settle after a change with the match paused. */
export const SETTLE = 90;
/** What the effects' random numbers start from, so sparks fly alike on every run. */
const FX_SEED = 1;

/** Opens the launcher with preset `gfx` on `map`, its preview and pictures loaded. */
export async function launcher(page: Page, gfx: string, map = DEFAULT_MAP, hash = ''): Promise<void> {
  await page.addInitScript((prefs) => localStorage.setItem('bastion3d.prefs', JSON.stringify(prefs)), {
    lobbyMap: map,
    gfx,
  });
  await openGame(page, 'bastion3d', hash);
  await page.locator('#map-preview[data-n]').waitFor();
  await page.waitForLoadState('networkidle');
}

/** Starts a match, then holds the clock and restarts what ran on during the load: the animation time, the wind and the
 *  HUD's refresh timers (a panel that opens two frames later shows its portrait's animation two frames behind). */
export async function match(page: Page, gfx: string, map?: MapSpec): Promise<void> {
  await launcher(page, gfx, map);
  await page.click('#b-start');
  await matchStarted(page);
  // rest the pointer on the minimap: no hover tip, no edge scroll
  const mini = await page.locator('#mini').boundingBox();
  if (mini) await page.mouse.move(mini.x + mini.width / 2, mini.y + mini.height / 2);
  // those that follow during play would take random numbers from the sparks
  await page.evaluate('__dbg.allTextures()');
  await holdClock(page);
  await ev(
    page,
    `__dbg.GU.uTime.value = 0; __dbg.fxRandom.state = ${FX_SEED}; __dbg.wind.reset(1, "clear"); __dbg.hudUpdate(1)`,
  );
}

/** Runs `start`, which starts a new game, and waits until it has begun. Rebuilding the map's view waits for the GPU;
 *  no frame runs meanwhile, so how long that takes leaves no trace. The random numbers start over as it starts, for the
 *  match draws its seed and textures still arriving take some for their ids, and once it has begun: each mesh built
 *  took some too, so a map drawn with more meshes would move every later spark. The camera starts at rest: a glide
 *  left over from the load changes which fires are in view and so how many random numbers their sparks take. */
export async function newGame(page: Page, start: () => Promise<unknown>): Promise<void> {
  await ev(
    page,
    `{ const D = __dbg, start = D.startGame;
      D.startGame = (...a) => { D.startGame = start; window.__reseed(); return (window.__begun = start(...a)); }; }`,
  );
  await start();
  await page.evaluate('window.__begun');
  await page.evaluate('window.__reseed()');
  await ev(page, `__dbg.fxRandom.state = ${FX_SEED}`);
  await ev(page, '{ const C = __dbg.CAM; C.dist = C.tdist; C.yaw = C.tyaw; }');
}

/** Pauses, puts the camera `dist` m from (x, z) and lets the picture settle. */
export async function frameOn(
  page: Page,
  x: number | string,
  z: number | string,
  dist: number,
  yaw = 'C.yaw',
): Promise<void> {
  await ev(
    page,
    `{ const C = __dbg.CAM; __dbg.setSpeed(0); __dbg.camFocus(${x}, ${z});
      C.tyaw = C.yaw = ${yaw}; C.tdist = C.dist = ${dist}; }`,
  );
  await stepFrames(page, SETTLE);
}

export async function dismissHint(page: Page): Promise<void> {
  const hint = page.locator('#hint button');
  // Closing a tip can show another one queued while the first match loaded.
  for (let i = 0; i < HINTS.length && (await hint.isVisible()); i++) await hint.dispatchEvent('click');
}
