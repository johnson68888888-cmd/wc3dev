// Playwright interaction tests: real mouse and keyboard input drive selection, orders, camera and building.
import { expect, type Page, test } from '@playwright/test';
import { ev, frames, open, type Pt, project, settle, soldierPoints } from './view.ts';

const buildings = (page: Page, filter = 'true') =>
  ev<number>(page, `__dbg.BLD.filter((b) => b.alive && ${filter}).length`);

/** Open construction explicitly when the town hall is showing its fortification card. */
async function selectHall(page: Page): Promise<void> {
  await ev(
    page,
    `__dbg.sel.units.clear(), __dbg.sel.bs.clear(),
    __dbg.sel.bs.add(__dbg.BLD.find((b) => b.alive && b.def.key === 'cc'))`,
  );
  await frames(page);
  await expect(page.locator('#technology')).toBeVisible();
  await page.keyboard.press('KeyB');
  await expect(page.locator('#card [data-key="tower"]')).toBeVisible();
}

/** Moves the placement preview over a grid of screen points until the placement is valid. */
async function findSpot(page: Page, moveTo: (p: Pt) => Promise<void>): Promise<Pt> {
  const vw = await ev<number>(page, 'innerWidth');
  const vh = await ev<number>(page, 'innerHeight');
  for (let y = vh * 0.3; y < vh * 0.7; y += 30) {
    for (let x = vw * 0.25; x < vw * 0.75; x += 30) {
      // the cursor follows window pointermoves, but a press over a HUD panel never reaches the canvas
      if (!(await ev<boolean>(page, `document.elementFromPoint(${x}, ${y}) instanceof HTMLCanvasElement`))) continue;
      await moveTo([x, y]);
      await frames(page);
      if (await ev<boolean>(page, '__dbg.place.ok')) return [x, y];
    }
  }
  throw new Error('no valid building spot on screen');
}

/** Click select, box select, right-click order. */
async function mouseSelect(page: Page): Promise<void> {
  const m = page.mouse;
  const sol = await soldierPoints(page);
  const [s0x, s0y] = sol[0];
  await m.click(s0x, s0y);
  expect(await ev(page, '__dbg.sel.units.size')).toBe(1);

  const xs = sol.map((p) => p[0]);
  const ys = sol.map((p) => p[1]);
  await m.move(Math.min(...xs) - 30, Math.min(...ys) - 30);
  await m.down();
  await m.move(Math.max(...xs) + 30, Math.max(...ys) + 30, { steps: 5 });
  const box = await page.locator('#box').boundingBox();
  expect(Math.abs((box?.width ?? 0) - (Math.max(...xs) - Math.min(...xs) + 60))).toBeLessThan(4);
  await m.up();
  await expect(page.locator('#box')).toBeHidden();
  expect(await ev(page, '__dbg.sel.units.size')).toBe(sol.length);

  await m.click(640, 300, { button: 'right' });
  expect(await ev(page, '[...__dbg.sel.units].filter((s) => s.path).length')).toBeGreaterThan(0);
  expect(await ev(page, '__dbg.SESSION.speed')).toBe(1); // paused right-click move resumes 1×
}
/** Wheel zoom, middle-drag rotation, the pause key pauses / resumes. */
async function mouseCamera(page: Page): Promise<void> {
  const m = page.mouse;
  const d0 = await ev<number>(page, '__dbg.CAM.tdist');
  await m.move(640, 400);
  await m.wheel(0, 300);
  await expect.poll(() => ev<number>(page, '__dbg.CAM.tdist')).toBeGreaterThan(d0);

  const yaw0 = await ev<number>(page, '__dbg.CAM.tyaw');
  await m.down({ button: 'middle' });
  await m.move(740, 400, { steps: 5 });
  expect(await ev(page, '__dbg.CAM.rotating')).toBe(true);
  await m.up({ button: 'middle' });
  expect(await ev<number>(page, '__dbg.CAM.tyaw')).not.toBeCloseTo(yaw0);
  expect(await ev(page, '__dbg.CAM.rotating')).toBe(false);
  await page.keyboard.press('Backquote');
  expect(await ev(page, '__dbg.SESSION.speed')).toBe(0);
  await page.keyboard.press('Backquote');
  expect(await ev(page, '__dbg.SESSION.speed')).toBe(1);
  await page.keyboard.press('Backquote');
  expect(await ev(page, '__dbg.SESSION.speed')).toBe(0);
}
/** Shift+1 / Ctrl+2 store groups, Esc clears the selection, 1 recalls; a double click selects one kind on screen. */
async function mouseGroups(page: Page): Promise<void> {
  const all = await ev<number>(page, '__dbg.sel.units.size');
  await page.keyboard.press('Shift+Digit1');
  await page.keyboard.press('Control+Digit2');
  await expect(page.locator('#groups button')).toHaveCount(2);
  await page.keyboard.press('Escape');
  expect(await ev(page, '__dbg.sel.units.size')).toBe(0);
  await page.keyboard.press('Digit1');
  expect(await ev(page, '__dbg.sel.units.size')).toBe(all);

  await expect(page.locator('#sel .grp h3')).toHaveText('编队 1');
  const [s0x, s0y] = (await soldierPoints(page))[0];
  await page.mouse.dblclick(s0x, s0y);
  const kind = '__dbg.SOL.filter((s) => s.alive && s.def === __dbg.SOL.find((t) => t.alive).def).length';
  expect(await ev(page, '__dbg.sel.units.size')).toBe(await ev<number>(page, kind));
}
/** Idle quick-build works directly on unbound digit keys; B opens the build menu from anywhere. */
async function hallBuildPage(page: Page): Promise<void> {
  await page.keyboard.press('Escape');
  await page.keyboard.press('Digit5');
  expect(await ev(page, '__dbg.place.key')).toBe('tower');
  await page.keyboard.press('Escape');
  expect(await ev(page, '__dbg.place.key')).toBe(null);
  await page.keyboard.press('KeyB');
  await page.keyboard.press('Digit5');
  expect(await ev(page, '__dbg.place.key')).toBe('tower');
  await page.keyboard.press('Escape');
  await selectHall(page);
}
/** Builds with `key` by dragging `px` from a valid spot; expects more than one new building matching `filter`. */
async function dragBuild(page: Page, key: string, filter: string, px: number): Promise<void> {
  const m = page.mouse;
  await selectHall(page);
  await page.keyboard.press(key);
  const n0 = await buildings(page, filter);
  const [x, y] = await findSpot(page, (p) => m.move(...p));
  await m.down();
  await m.move(x + px, y, { steps: 6 });
  await m.up();
  await expect.poll(() => buildings(page, filter)).toBeGreaterThan(n0 + 1);
  await page.keyboard.press('Escape');
  expect(await ev(page, '__dbg.place.key')).toBe(null);
}
/** Town hall build page, 5 then a click places a tower, a drag builds a wall line and a row of houses. */
async function mouseBuild(page: Page): Promise<void> {
  const m = page.mouse;
  // the camera test just zoomed and rotated: still easing, the spot under the cursor would drift before the click
  await settle(page);
  await hallBuildPage(page);
  await page.keyboard.press('Digit5');
  expect(await ev(page, '__dbg.place.key')).toBe('tower');
  const b0 = await buildings(page);
  const spot = await findSpot(page, ([x, y]) => m.move(x, y));
  await m.click(...spot);
  await expect.poll(() => buildings(page)).toBe(b0 + 1);
  expect(await ev(page, '__dbg.place.key')).toBe(null);
  await dragBuild(page, 'Digit3', 'b.def.wall', 90);
  await ev(page, '__dbg.G.wallet[0].gold = 9999, __dbg.G.wallet[0].wood = 9999');
  await dragBuild(page, 'Digit1', "b.def.key === 'house'", 200);
}

test('mouse and keyboard: select, box select, order, groups, camera, build', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  // Keep the initial building budget available throughout the manual build exercise.
  await page.locator('.deputy-bar [data-level="0"]').click();
  await mouseSelect(page);
  await mouseGroups(page);
  await mouseCamera(page);
  await mouseBuild(page);
  expect(errors).toEqual([]);
});

test('hostile tower shows attack cursor and accepts both right-click and aimed attack', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await page.locator('.deputy-bar [data-level="0"]').click();
  const id = await ev<number>(
    page,
    `(() => {
    const d=__dbg;
    d.setSpeed(0);
    const b=d.placeBuilding('spike',7,6,true);
    b.seen=true;
    d.sel.bs.clear();
    d.sel.units.add(d.SOL[0]);
    return b.id;
  })()`,
  );
  const [point] = await project(page, `[[__dbg.BLD[${id}].x,1.9,__dbg.BLD[${id}].z]]`);
  await page.mouse.move(...point);
  await expect(page.locator('#vcursor')).toHaveAttribute('data-cur', 'attack');
  await page.mouse.click(...point, { button: 'right' });
  const order = '__dbg.SOL[0].order.target';
  expect(await ev(page, order)).toBe(-2 - id);
  await page.keyboard.press('KeyS');
  expect(await ev(page, order)).not.toBe(-2 - id);
  await page.keyboard.press('KeyA');
  await page.mouse.click(...point);
  expect(await ev(page, order)).toBe(-2 - id);
  expect(errors).toEqual([]);
});
