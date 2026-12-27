// Real battlefield. Count both the projected enemies and the positions actually visible in the colour pass.
import { expect, type Page, test } from '@playwright/test';
import { expectRealGPU, matchStarted, openGame, watchErrors } from '../../../e2e-utils.ts';
import { DEFAULT_MAP } from '../src/data/map.ts';
import { DEFAULT_RULES } from '../src/data/rules.ts';
import { stressArmy, stressBoosts, stressEnemies } from '../src/dev/army-stress.ts';
import { ZSTATE } from '../src/zombies/zombies.ts';
import { countBattle } from '../tools/siege/screen.ts';
import { ev, frames } from './view.ts';

const ENEMIES = 10_000;
const TROOPS = 1_200;

async function battlefield(page: Page, draw: boolean): Promise<void> {
  await page.addInitScript(() => {
    localStorage.setItem('bastion3d.prefs', JSON.stringify({ hpBars: 'always', camMax: 180 }));
  });
  await openGame(page, 'bastion3d', draw ? '#perf' : '#nodraw');
  if (draw) await expectRealGPU(page);
  await page.locator('#b-start').dispatchEvent('click');
  await matchStarted(page);
  const map = { ...DEFAULT_MAP, fog: 'off', trees: 'sparse' };
  const rules = { ...DEFAULT_RULES, horde: 'off' };
  await ev(page, `__dbg.startGame(1, ${JSON.stringify(map)}, ${JSON.stringify(rules)})`);
  await ev(page, '__dbg.setSpeed(0)');
  if (draw) await ev(page, '__dbg.allTextures()');
  const army = stressArmy(TROOPS, 'storm');
  const horde = stressEnemies(ENEMIES, 'storm');
  await ev(
    page,
    `(() => {
    const d = __dbg, { Z, CAM, sel } = d, g = d.saveGame();
    g.g.unitBoosts = ${JSON.stringify(stressBoosts(true))};
    d.loadGame(g);
    d.setSpeed(0);
    d.G.nextWave = 1e8;
    sel.bs.clear();
    sel.units.clear();
    for (const unit of ${JSON.stringify(army)}) sel.units.add(d.uSpawn(...unit));
    for (const [kind, x, z, hp] of ${JSON.stringify(horde)}) {
      const k = 1 + 0.6 * Math.max(0, (Math.hypot(x,z) - 19) / 36);
      const i = d.zSpawn(kind, x*k, z/k, true, 1);
      if (i < 0) throw new Error('Enemy capacity exhausted');
      Z.hp[i] = Z.mhp[i] = hp;
      Z.px[i] = Z.x[i];
      Z.pz[i] = Z.z[i];
    }
    d.scale.pin(0);
    d.camFocus(0,19);
    CAM.yaw = CAM.tyaw = 0;
    CAM.tdist = CAM.dist = 180;
  })()`,
  );
  await frames(page);
}

// Ignore unrelated camp guards, inactive batches, shadow draws and any second draw of the same unit.
async function countVisible(page: Page): Promise<void> {
  const counts = await countBattle(page, ENEMIES, ZSTATE.active);
  expect(counts.visible).toBe(ENEMIES);
  expect(counts.field).toBe(ENEMIES);
  expect(counts.bars).toBeGreaterThanOrEqual(ENEMIES + TROOPS);
}

test('empowered army and 10k on screen, scroll to the last unit and inspect its live effects @perf', async ({
  page,
}) => {
  const errors = await watchErrors(page);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await battlefield(page, true);
  await countVisible(page);
  await inspectTroops(page);
  expect(errors).toEqual([]);
});

test('the compact army panel keeps the last unit and shows all eight triggers', async ({ page }) => {
  const errors = await watchErrors(page);
  await page.setViewportSize({ width: 1366, height: 768 });
  await battlefield(page, false);
  await inspectTroops(page);
  expect(errors).toEqual([]);
});

async function inspectTroops(page: Page): Promise<void> {
  const grid = page.locator('#sel .ugrid');
  await expect(page.locator('#sel header .tab')).toHaveCount(4);
  await expect(grid).toBeVisible();
  expect(await grid.locator('.u').count()).toBeLessThan(TROOPS / 4);
  await grid.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
  });
  await frames(page);
  await grid.locator('.u').last().click();
  expect(await ev(page, '__dbg.sel.units.size === 1 && __dbg.sel.units.has(__dbg.SOL.at(-1))')).toBe(true);
  await expect(page.locator('#sel .troop-stats')).toContainText('20.5%');
  const skills = page.locator('#sel .troop-skills .sr');
  await expect(skills).toHaveCount(8);
  await skills.first().hover();
  await expect(page.locator('#tip')).toBeVisible();
  await page.mouse.move(160, 420);
  await ev(page, '__dbg.setSpeed(1)');
  await page.waitForFunction(`__dbg.G.troopWar.queue.length && __dbg.SOL.filter(s => s.battle?.stacks).length > 100`);
  await ev(page, `__dbg.setSpeed(0); for (const s of __dbg.SOL.slice(-${TROOPS})) if (s.alive) __dbg.sel.units.add(s)`);
  await page
    .locator('#sel header .tab')
    .first()
    .click({ modifiers: ['Control'] });
  await expect.poll(() => ev(page, '__dbg.sel.units.size')).toBe(TROOPS / 4);
}
