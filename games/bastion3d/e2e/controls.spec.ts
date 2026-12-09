// Playwright interaction tests: real mouse, keyboard and touch input drive selection, orders, camera and building.
import { type Browser, type CDPSession, devices, expect, type Page, test } from '@playwright/test';
import { ev, frames, open, type Pt, settle, soldierPoints } from './view.ts';

const buildings = (page: Page, filter = 'true') =>
  ev<number>(page, `__dbg.BLD.filter((b) => b.alive && ${filter}).length`);

/** Selects the town hall: the build menu is only offered with it selected. */
async function selectHall(page: Page): Promise<void> {
  await ev(
    page,
    `__dbg.sel.units.clear(), __dbg.sel.bs.clear(),
    __dbg.sel.bs.add(__dbg.BLD.find((b) => b.alive && b.def.key === 'cc'))`,
  );
  await frames(page); // the next frame opens the town hall's build page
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
  await expect(page.locator('#card [data-act="place"]').first()).toBeVisible();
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
  await ev(page, '__dbg.G.gold = 9999, __dbg.G.wood = 9999');
  await dragBuild(page, 'Digit1', "b.def.key === 'house'", 200);
}

test('mouse and keyboard: select, box select, order, groups, camera, build', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await mouseSelect(page);
  await mouseGroups(page);
  await mouseCamera(page);
  await mouseBuild(page);
  expect(errors).toEqual([]);
});

async function phone(browser: Browser) {
  const ctx = await browser.newContext({ ...devices['iPhone 13'], deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  return { ctx, page, cdp };
}
const touch = (cdp: CDPSession, type: string, pts: Pt[]) =>
  cdp.send('Input.dispatchTouchEvent', {
    type: type as 'touchStart',
    touchPoints: pts.map(([x, y], id) => ({ x, y, id })),
  });
async function tap(page: Page, cdp: CDPSession, p: Pt, holdMs = 40) {
  await touch(cdp, 'touchStart', [p]);
  await page.waitForTimeout(holdMs);
  await touch(cdp, 'touchEnd', []);
  await frames(page);
}
async function drag(page: Page, cdp: CDPSession, from: Pt[], to: Pt[], steps = 6) {
  await touch(cdp, 'touchStart', from);
  for (let k = 1; k <= steps; k++) {
    const t = k / steps;
    await touch(
      cdp,
      'touchMove',
      from.map(([x, y], i) => [x + (to[i][0] - x) * t, y + (to[i][1] - y) * t]),
    );
  }
  await touch(cdp, 'touchEnd', []);
  await frames(page);
  // Chrome swallows the click of a tap that comes milliseconds after a drag; a person always pauses longer
  await page.waitForTimeout(500);
}
const tapEl = async (page: Page, cdp: CDPSession, sel: string) => {
  const r = await page.locator(sel).boundingBox();
  if (!r) throw new Error(`${sel} not visible`);
  await tap(page, cdp, [r.x + r.width / 2, r.y + r.height / 2]);
};

/** One-finger pan and two-finger pinch zoom. */
async function touchCamera(page: Page, cdp: CDPSession): Promise<void> {
  const c0 = await ev<Pt>(page, '[__dbg.CAM.tx, __dbg.CAM.tz]');
  await drag(page, cdp, [[200, 300]], [[110, 360]]);
  const c1 = await ev<Pt>(page, '[__dbg.CAM.tx, __dbg.CAM.tz]');
  expect(Math.hypot(c1[0] - c0[0], c1[1] - c0[1])).toBeGreaterThan(1);

  const d0 = await ev<number>(page, '__dbg.CAM.tdist');
  const apart: Pt[] = [
    [150, 300],
    [250, 300],
  ];
  const close: Pt[] = [
    [190, 300],
    [210, 300],
  ];
  await drag(page, cdp, apart, close, 5);
  expect(await ev<number>(page, '__dbg.CAM.tdist')).toBeGreaterThan(d0 * 1.5);
}
/** Tap select, the all-soldiers button, long-press order. */
async function touchOrders(page: Page, cdp: CDPSession): Promise<void> {
  await ev(page, '__dbg.camFocus(0, 6); __dbg.CAM.tdist = 40');
  await settle(page);
  const [sp] = await soldierPoints(page);
  await tap(page, cdp, sp as Pt);
  expect(await ev(page, '__dbg.sel.units.size')).toBe(1);

  await ev(page, '__dbg.sel.units.clear()'); // the idle quick-action dock offers "all soldiers"
  await tapEl(page, cdp, '#idle-dock [data-act="allsol"]');
  expect(await ev<number>(page, '__dbg.sel.units.size')).toBeGreaterThan(1);
  await tap(page, cdp, [300, 250], 700);
  expect(await ev(page, '[...__dbg.sel.units].filter((s) => s.path).length')).toBeGreaterThan(0);
}
/** Tower and wall line through the confirm bar. */
async function touchBuild(page: Page, cdp: CDPSession): Promise<void> {
  await selectHall(page); // the town hall's card is the build page
  await tapEl(page, cdp, '#card [data-key="tower"]');
  expect(await ev(page, '__dbg.place.key')).toBe('tower');
  await expect(page.locator('#tconf')).toBeVisible();
  const b0 = await buildings(page);
  await findSpot(page, (p) => tap(page, cdp, p));
  await tapEl(page, cdp, '#t-ok');
  await expect.poll(() => buildings(page)).toBe(b0 + 1);
  await expect(page.locator('#tconf')).toBeHidden();

  await selectHall(page);
  await tapEl(page, cdp, '#card [data-key="wall"]');
  const w0 = await buildings(page, 'b.def.wall');
  // touch builds only when the whole line is valid (the confirm button is disabled otherwise)
  await findSpot(page, ([x, y]) => drag(page, cdp, [[x, y]], [[x + 90, y]]));
  expect(await ev<number>(page, '__dbg.place.fps.length')).toBeGreaterThan(1);
  await tapEl(page, cdp, '#t-ok');
  await expect.poll(() => buildings(page, 'b.def.wall')).toBeGreaterThan(w0 + 1);
  await tapEl(page, cdp, '#t-no');
  expect(await ev(page, '__dbg.place.key')).toBe(null);
}

test('touch: pan, pinch, tap select, long press order, build with confirm bar', async ({ browser }) => {
  const { ctx, page, cdp } = await phone(browser);
  const errors = await open(page, (s) => tapEl(page, cdp, s));
  expect(await ev(page, 'document.body.classList.contains("touch")')).toBe(true);
  await touchCamera(page, cdp);
  await touchOrders(page, cdp);
  await touchBuild(page, cdp);
  expect(errors).toEqual([]);
  await ctx.close();
});
