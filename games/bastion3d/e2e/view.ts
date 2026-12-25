// Shared by the bastion3d interaction specs: open the game paused with the camera settled, project world points.
import type { Page } from '@playwright/test';
import { matchStarted, nextFrames, openGame, watchErrors } from '../../../e2e-utils.ts';
import { DEFAULT_MAP } from '../src/data/map.ts';
import type { LegacyRec } from '../src/meta/legacy.ts';

export type Pt = [number, number];
export const ev = <T>(page: Page, js: string): Promise<T> => page.evaluate(js) as Promise<T>;
export const frames = (page: Page): Promise<void> => nextFrames(page, 2);

/** Opens the game without GPU drawing (#nodraw: logic, camera and DOM still run), started paused, camera settled. */
export async function open(page: Page, start: (sel: string) => Promise<void>): Promise<string[]> {
  const errors = await watchErrors(page);
  await classicMap(page);
  await openGame(page, 'bastion3d', '#nodraw');
  await start('#b-start');
  await matchStarted(page);
  await ev(page, '__dbg.setSpeed(0); __dbg.camFocus(0, 6); __dbg.CAM.tdist = 40');
  await settle(page);
  return errors;
}

/** The launcher starts on DEFAULT_MAP (medium, camp at the centre) instead of its large random-spawn default: the
 *  specs place things around the origin. Only on the tab's first load: a reload within a spec keeps its prefs (the
 *  script can see an empty localStorage then, so a session flag, not the prefs, marks it done). */
export async function classicMap(page: Page): Promise<void> {
  await page.addInitScript((map) => {
    if (sessionStorage.getItem('e2e.classicMap')) return;
    sessionStorage.setItem('e2e.classicMap', '1');
    const prefs = JSON.parse(localStorage.getItem('bastion3d.prefs') ?? '{}');
    localStorage.setItem('bastion3d.prefs', JSON.stringify({ lobbyMap: map, ...prefs }));
  }, DEFAULT_MAP);
}

/** Ends camera easing (zoom / rotation), so a screen point stays on the same ground spot between checks. */
export async function settle(page: Page): Promise<void> {
  await ev(page, '__dbg.CAM.dist = __dbg.CAM.tdist; __dbg.CAM.yaw = __dbg.CAM.tyaw');
  await frames(page);
}

/** Screen points of world points given as a JS expression of [x, y, z] triples. */
export const project = (page: Page, points: string): Promise<Pt[]> =>
  ev<Pt[]>(
    page,
    `(${points}).map(([x, y, z]) => {
      const v = new (__dbg.camera.position.constructor)(x, y, z).project(__dbg.camera);
      return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
    })`,
  );
export const soldierPoints = (page: Page): Promise<Pt[]> =>
  project(page, '__dbg.SOL.filter((s) => s.alive).map((s) => [s.x, 1, s.z])');

/** Gives the player this legacy record (meta/legacy.ts; fields left out as in a new one) and opens the page again. */
export async function putLegacy(page: Page, rec: Partial<LegacyRec>): Promise<void> {
  const fresh: LegacyRec = { v: 1, shards: 0, vault: [], tree: {}, trial: 0, codex: [], paid: [], ach: [] };
  await page.evaluate(
    async (rec) => {
      const { promise, resolve } = Promise.withResolvers<IDBDatabase>();
      const req = indexedDB.open('bastion3d-legacy', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('saves');
      req.onsuccess = () => resolve(req.result);
      const db = await promise;
      const done = Promise.withResolvers<void>();
      const tx = db.transaction('saves', 'readwrite');
      tx.objectStore('saves').put(rec, 'legacy');
      tx.oncomplete = () => done.resolve();
      await done.promise;
      db.close();
    },
    { ...fresh, ...rec },
  );
  await page.reload();
}
