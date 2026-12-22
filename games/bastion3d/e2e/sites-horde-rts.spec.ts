// GPU acceptance: the normal simulation builds the temple and starts incubation before the user selects it.
import { expect, test } from '@playwright/test';
import { expectRealGPU, matchStarted, nextFrames, openGame, watchErrors } from '../../../e2e-utils.ts';
import { DEFAULT_MAP } from '../src/data/map.ts';
import { DEFAULT_RULES } from '../src/data/rules.ts';
import { classicMap, ev, project, settle } from './view.ts';

test('inspect a working temple in a running colony @perf', async ({ page }) => {
  const errors = await watchErrors(page);
  await classicMap(page);
  await openGame(page, 'bastion3d', '#perf');
  console.log(await expectRealGPU(page));
  await page.click('#b-start');
  await matchStarted(page);
  const rules = DEFAULT_RULES;
  const map = { ...DEFAULT_MAP, fog: 'off' };
  await ev(page, `__dbg.startGame(1,${JSON.stringify(map)},${JSON.stringify(rules)})`);
  const info = await ev<{ id: number; name: string }>(
    page,
    `(()=>{
 const d=__dbg;
 d.setSpeed(0);d.newGame(1,4,${JSON.stringify(map)},${JSON.stringify(rules)});
 d.command({t:'deputy',level:4,on:true});
 for(let k=0;k<28000&&!d.G.over;k++){
   d.simStep(1/d.SIM_HZ);d.EV.clear();
   if(k%d.SIM_HZ)continue;
   const job=d.G.factions.find(f=>f.horde).horde.industry.jobs.find(o=>o.product.startsWith('F'));
   if(!job||d.G.time<job.start+25)continue;
   const b=d.BLD[job.site]; d.camFocus(b.x,b.z);d.CAM.tdist=37;
   return {id:b.id,name:b.def.name};
 }
 throw Error('no natural incubation');
 })()`,
  );
  await settle(page);
  await nextFrames(page, 16);
  const hint = page.locator('#hint button');
  if (await hint.isVisible()) await hint.click();
  // A sleeping guard's expanded pick radius overlaps this temple at standard zoom.
  const [[x, y]] = await project(page, `[__dbg.BLD[${info.id}]].map(b=>[b.x,1,b.z])`);
  await page.mouse.click(x, y);
  await page.mouse.move(300, 400);
  await expect(page.locator('#sel')).toContainText(info.name);
  await expect(page.locator('#sel')).toContainText('培育');
  await page.screenshot({ path: 'shots/horde-rts/temple.png' });
  await ev(
    page,
    `(()=>{
   const d=__dbg;
   for(let k=0;k<6000&&!d.G.over;k++){
    const gate=d.BLD.find(b=>b.def.key==='D02'&&b.alive&&b.done);
    if(gate){d.camFocus(gate.x,gate.z);d.CAM.tdist=32;return;}
    d.simStep(1/d.SIM_HZ);d.EV.clear();
   }
   throw Error('no complete curtain');
  })()`,
  );
  await settle(page);
  await nextFrames(page, 16);
  await page.screenshot({ path: 'shots/horde-rts/rampart.png' });
  expect(errors).toEqual([]);
});
