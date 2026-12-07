// Playwright: floating combat text: white hit numbers and big red crits over the battlefield, switched off from the
// top bar's 设置 popover, the switch kept across a reload.
import { expect, type Page, test } from '@playwright/test';
import { ev, open } from './view.ts';

const shown = (page: Page, kind: string) => page.locator(`#floats .ft.${kind}:not([hidden])`);

/** A hero (crit odds `crit`) facing a zombie that can't die, near the camera's focus; the game runs. */
async function duel(page: Page, crit: number): Promise<void> {
  await ev(
    page,
    `const d = __dbg;
    d.Z.n = 0;
    const p = d.groundAt(640, 360, new (d.camera.position.constructor)());
    const s = d.uSpawn('hero', p.x, p.z);
    s.def = { ...s.def, crit: ${crit} };
    const i = d.zSpawn(0, p.x + 6, p.z, true);
    d.Z.hp[i] = d.Z.mhp[i] = 1e7;
    d.setSpeed(1);`,
  );
}

test('floating text: white hits, red crits; the 设置 switch hides them and is kept', async ({ page }) => {
  const errors = await open(page, (s) => page.click(s));
  await duel(page, 1);
  await expect(shown(page, 'crit').first()).toBeVisible({ timeout: 15_000 });
  await expect(shown(page, 'crit').first()).toHaveText(/^\d+!$/);
  await ev(page, '__dbg.SOL.forEach((s) => { s.def = { ...s.def, crit: 0 }; })');
  await expect(shown(page, 'hit').first()).toBeVisible({ timeout: 15_000 });

  await page.click('#prefs-btn');
  await page.click('#prefs [data-tab="ui"]');
  await page.locator('#prefs [data-pref="dmgText"]').uncheck();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(2000); // every label shown before the switch has faded
  await expect(shown(page, 'hit')).toHaveCount(0);
  expect(JSON.parse((await ev<string>(page, "localStorage.getItem('bastion3d.prefs')")) ?? '{}')).toMatchObject({
    dmgText: false,
  });
  await page.reload();
  await page.waitForFunction(() => (window as { __ready?: boolean }).__ready, null, { timeout: 120_000 });
  await page.click('#b-start');
  await page.click('#prefs-btn');
  await page.click('#prefs [data-tab="ui"]');
  await expect(page.locator('#prefs [data-pref="dmgText"]')).not.toBeChecked();
  await expect(page.locator('#prefs [data-pref="critText"]')).toBeChecked();
  expect(errors).toEqual([]);
});
