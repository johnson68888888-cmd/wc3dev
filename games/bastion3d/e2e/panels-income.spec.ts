// Gold and wood use the same completed seconds on both sides of a paused HUD.
import { expect, test } from '@playwright/test';
import { expectRealGPU, matchStarted, openGame, watchErrors } from '../../../e2e-utils.ts';
import { classicMap, ev, frames, settle } from './view.ts';

test('city ledger: minute income, spending and net fit the resource tip', async ({ page }) => {
  const errors = await watchErrors(page);
  await classicMap(page);
  // Without WebGPU the production launcher stops at its compatibility notice.
  await openGame(page, 'bastion3d', process.env.LEDGER_SHOTS ? '' : '#nodraw');
  await page.click('#b-start');
  await matchStarted(page);
  await ev(page, '__dbg.setSpeed(0); __dbg.camFocus(0, 6); __dbg.CAM.tdist = 40');
  await settle(page);
  if (process.env.LEDGER_SHOTS) console.log(await expectRealGPU(page));
  await ev(page, '{const d=__dbg;for(let i=0;i<65*d.SIM_HZ;i++)d.simStep(1/d.SIM_HZ)}');
  await frames(page);
  for (const key of ['gold', 'wood']) {
    await page.locator(`#c-${key}`).hover();
    await expect(page.getByText(/近 60 秒.*收入.*支出/).first()).toBeVisible();
    const net = page.getByText(/净收支/).first();
    await expect(net).toHaveText(key === 'gold' ? /金$/ : /木$/);
    await expect(net).toBeInViewport();
    if (process.env.LEDGER_SHOTS) await page.screenshot({ path: `shots/econ-${key}.jpg`, quality: 92 });
  }
  expect(errors).toEqual([]);
});
