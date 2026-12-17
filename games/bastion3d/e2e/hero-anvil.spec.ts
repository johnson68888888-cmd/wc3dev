// The actual HUD keeps the battlefield visible and charges only at explicit action boundaries.
import { expect, type Page, test } from '@playwright/test';
import { expectRealGPU, matchStarted, openGame, watchErrors } from '../../../e2e-utils.ts';
import { classicMap, ev, frames, project, settle } from './view.ts';

async function scene(page: Page) {
  const errors = await watchErrors(page);
  await classicMap(page);
  await openGame(page, 'bastion3d');
  await page.click('#b-start');
  await matchStarted(page);
  if (process.env.ANVIL_SHOTS) console.log(await expectRealGPU(page));
  await ev(page, '__dbg.setSpeed(0); __dbg.camFocus(0, 6); __dbg.CAM.tdist = 40');
  await settle(page);
  await ev(
    page,
    `{
 const d=__dbg;
 const p=d.groundAt(640,230,new (d.camera.position.constructor)());
 const a=d.placeBuilding('altar',p.x,p.z,true);
 d.G.wallet[0].gold=5000;
 d.command({t:'train',id:a.id,unit:'hero'});
 for(let i=0;i<20*d.SIM_HZ;i++)d.simStep(1/d.SIM_HZ);
 d.G.hero.items[0]={base:'bow',lv:8,q:3,aff:[{k:'dmg',v:8},{k:'rate',v:0.1,t:2},{k:'agi',v:8,t:3}]};
 d.G.hero.items[1]={base:'quiver',lv:6,q:2,aff:[{k:'dmg',v:6},{k:'rate',v:0.09,t:3}]};
 Object.assign(d.G.mats,{scrap:86,dust:8,essence:7,rubyChip:2,jadeChip:2,sapphireChip:2});
 }`,
  );
  await frames(page);
  const [h] = await project(page, '__dbg.SOL.filter(s=>s.def.hero).map(s=>[s.x,1,s.z])');
  await page.mouse.click(...h);
  await expect(page.locator('#inv')).toBeVisible();
  return errors;
}
async function capture(page: Page, name: string) {
  await page.mouse.move(260, 300);
  await frames(page);
  const panel = page.locator('.anvil');
  await expect(panel).toBeVisible();
  expect(
    await panel.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return (
        r.top >= 0 &&
        r.left >= 0 &&
        r.right <= innerWidth &&
        r.bottom <= innerHeight &&
        e.scrollWidth <= e.clientWidth + 1
      );
    }),
  ).toBe(true);
  if (process.env.ANVIL_SHOTS) await page.screenshot({ path: `shots/forge-live-${name}.jpg`, quality: 93 });
}
test('equipment flyout: paid comparison, recipe, promotion and automation', async ({ page }) => {
  const errors = await scene(page);
  await page.click('[data-forge="reroll"]');
  await page.locator('[data-inscribe="old"]').last().click();
  expect(await ev(page, '__dbg.G.mats.dust')).toBe(8);
  await page.click('[data-roll]');
  const wanted = await ev(page, '__dbg.G.hero.items[0].ink.choices[1]');
  await page.locator('[data-inscribe="new"]').nth(1).click();
  await capture(page, 'ink');
  await page.click('[data-apply-ink]');
  expect(await ev(page, '__dbg.G.hero.items[0].aff[2]')).toEqual(wanted);
  expect(await ev(page, '__dbg.G.mats.dust')).toBe(7);
  await page.click('[data-material="scrap"]');
  await page.click('[data-plan="mail"]');
  await page.click('[data-chip="1"]');
  await capture(page, 'smith');
  await page.click('[data-make]');
  expect(await ev(page, '__dbg.G.hero.items[6].base')).toBe('mail');
  await page.click('[data-forge="promote"]');
  await page.locator('[data-legend]').last().click();
  await capture(page, 'promotion');
  expect(await ev(page, '__dbg.G.mats.essence')).toBe(7);
  await page.click('[data-rise]');
  expect(await ev(page, '__dbg.G.mats.essence')).toBe(4);
  await page.click('.auto-gear');
  await page.check('[data-auto="pick"]');
  await page.check('[data-auto="up"]');
  await page.selectOption('[aria-label="精铁保留"]', '40');
  await capture(page, 'settings');
  await page.click('[data-auto-save]');
  expect(await ev(page, '__dbg.G.loot.options')).toMatchObject({ reserve: 40, radius: 2, cap: 10 });
  await page.click('[data-forge="smith"]');
  await page.keyboard.press('Escape');
  await expect(page.locator('.anvil')).toHaveCount(0);
  expect(errors).toEqual([]);
});
