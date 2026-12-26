// GPU acceptance: the normal simulation builds the temple and starts incubation before the user selects it.

import { expect, test } from '@playwright/test';
import { expectRealGPU, matchStarted, nextFrames, openGame, watchErrors } from '../../../e2e-utils.ts';
import { DEFAULT_MAP } from '../src/data/map.ts';
import { MAP_PRESETS } from '../src/data/map-presets.ts';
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

const keyList = ['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'T01', 'T02', 'T03', 'T04', 'T05', 'T02'];
test('colony sites share geometry but keep separate work orders and disappear out of sight @perf', async ({ page }) => {
  const errors = await watchErrors(page);
  await classicMap(page);
  await openGame(page, 'bastion3d', '#perf');
  console.log(await expectRealGPU(page));
  await page.click('#b-start');
  await matchStarted(page);
  const map = { ...DEFAULT_MAP, fog: 'off', trees: 'sparse' };
  await ev(page, `__dbg.startGame(2.5,${JSON.stringify(map)},${JSON.stringify(DEFAULT_RULES)})`);
  await ev(
    page,
    `(()=>{
 const d=__dbg
 d.setSpeed(0)
 const f=d.G.factions.findIndex(o=>o.horde)
 const h=d.G.factions[f].horde
 const ids=${JSON.stringify(keyList)}
 ids.forEach((key,i)=>{
 const b=d.placeBuilding(key,i%4*6-9,Math.floor(i/4)*6-23,true,f)
 b.seen=true
 const product={T01:'blood',T02:'armour',T03:'silk',T04:'H04'}[key]
 if(product&&i<11)h.industry.jobs.push({site:b.id,product,start:d.G.time,end:d.G.time+30,retry:0,serial:300+i})
 })
 d.camFocus(0,-16)
 d.CAM.tdist=37
 })()`,
  );
  await settle(page);
  const hint = page.locator('#hint button');
  if (await hint.isVisible()) await hint.click();
  const count = `__dbg.scene.children.flatMap(g=>g.children.filter(c=>${JSON.stringify(keyList)}.includes(c.name)))`;
  await expect.poll(() => ev(page, `${count}.length`), { timeout: 20000 }).toBeGreaterThanOrEqual(keyList.length);
  await ev(page, '__dbg.setSpeed(0.5)');
  await nextFrames(page, 65);
  await page.screenshot({ path: 'shots/horde-rts/works.png' });
  const pairs = await ev(
    page,
    `(()=>{const a=${count}.filter(o=>o.name==='T02').map(o=>o.getObjectByProperty('isMesh',true));
return [a[0].geometry===a[1].geometry,a[0].material!==a[1].material]})()`,
  );
  expect(pairs).toEqual([true, true]);
  await ev(page, '__dbg.setSpeed(0); __dbg.BLD.slice(-12).forEach(b=>{b.seen=false})');
  await nextFrames(page, 4);
  expect(await ev(page, `${count}.length`)).toBe(0);
  await ev(page, '__dbg.BLD.slice(-12).forEach(b=>{b.seen=true})');
  await nextFrames(page, 8);
  expect(await ev(page, `${count}.length`)).toBe(keyList.length);
  expect(errors).toEqual([]);
});

test('Hell trial toggle, objective and scouting orders @perf', async ({ page }) => {
  const errors = await watchErrors(page);
  await classicMap(page);
  await openGame(page, 'bastion3d', '#perf');
  console.log(await expectRealGPU(page));
  await page.click('[data-diff="2.5"]');
  await page.click('#menu [data-tab="rules"]');
  await expect(page.locator('[data-rule="endless:false"]')).toHaveAttribute('aria-pressed', 'true');
  await page.click('[data-rule="endless:true"]');
  await page.screenshot({ path: 'shots/horde-rts/endless.png' });
  await page.click('#menu [data-tab="play"]');
  await page.click('#b-start');
  await matchStarted(page);
  await ev(page, '__dbg.setSpeed(0)');
  expect(await ev(page, '__dbg.G.rules.endless')).toBe(true);
  const hint = page.locator('#hint button');
  if (await hint.isVisible()) await hint.click();
  await page.keyboard.press('F2');
  await page.locator('[aria-label="消息记录"]').click();
  await page.getByText('侦察与敌情', { exact: true }).click();
  await expect(page.locator('.scout-directions button')).toHaveCount(8);
  await page.screenshot({ path: 'shots/horde-rts/scouting.png' });
  await page.locator('.scout-directions button').first().click();
  expect(await ev(page, '__dbg.SOL.some(u=>u.f===0&&u.qn===1)')).toBe(true);
  expect(errors).toEqual([]);
});

test('paired gates and crossfire in a default campaign @perf', async ({ page }) => {
  const errors = await watchErrors(page);
  await classicMap(page);
  await openGame(page, 'bastion3d', '#perf');
  console.log(await expectRealGPU(page));
  await page.click('#b-start');
  await matchStarted(page);
  const hint = page.locator('#hint button');
  if (await hint.isVisible()) await hint.click();
  await ev(
    page,
    `(()=>{
   const d=__dbg;
   d.setSpeed(0);
   d.newGame(1,4,${JSON.stringify(DEFAULT_MAP)},${JSON.stringify(DEFAULT_RULES)});
   d.command({t:'deputy',level:4,on:true});
   for(let k=0;k<32000&&!d.G.over;k++){
     d.simStep(1/d.SIM_HZ);d.EV.clear();
     if(k%d.SIM_HZ||d.BLD.filter(b=>b.alive&&b.done&&b.def.key==='D02').length!==2)continue;
     d.camFocus(0,5);d.CAM.tdist=47;return;
   }
   throw Error('no gate pair');
  })()`,
  );
  await settle(page);
  await nextFrames(page, 24);
  await page.addStyleTag({ content: '#hud{visibility:hidden!important} #hud *{visibility:hidden!important}' });
  await page.screenshot({ path: 'shots/horde-rts/city.png' });
  // Reveal only the frozen board for the second photograph, after all simulation steps.
  await ev(
    page,
    `(()=>{
    const d=__dbg,c=d.G.factions.find(f=>f.horde).horde.industry.line.court;
    d.G.founded=false; for(const b of d.BLD)b.seen=true;
    d.camFocus(c.x,c.z);d.CAM.tdist=36;
  })()`,
  );
  await settle(page);
  await nextFrames(page, 30);
  await page.screenshot({ path: 'shots/horde-rts/court.png' });
  expect(errors).toEqual([]);
});

test('patrol sees a real incubation through normal fog @perf', async ({ page }) => {
  const errors = await watchErrors(page);
  await classicMap(page);
  await openGame(page, 'bastion3d', '#perf');
  console.log(await expectRealGPU(page));
  await page.click('#b-start');
  await matchStarted(page);
  const hint = page.locator('#hint button');
  if (await hint.isVisible()) await hint.click();
  await ev(
    page,
    `(()=>{const d=__dbg;d.setSpeed(0);
   d.newGame(1.5,29,${JSON.stringify(DEFAULT_MAP)},${JSON.stringify(DEFAULT_RULES)});
   d.command({t:'deputy',level:4,on:true});
   for(let k=0;k<1200*d.SIM_HZ&&!d.G.over;k++){
     d.simStep(1/d.SIM_HZ);d.EV.clear();
     if(d.G.loot.offers.length&&d.G.siege.intel?.some(r=>r.key==='F07'&&r.stage>=2))break;
   }
   if(!d.G.siege.intel?.some(r=>r.key==='F07'&&r.stage>=2))throw Error('no scouted incubation');
   d.camFocus(0,1);d.CAM.tdist=52;
  })()`,
  );
  await settle(page);
  const reward = page.locator('.boss-choice');
  await expect(reward).toBeVisible();
  await page.locator('[aria-label="消息记录"]').click();
  await expect(reward).toBeHidden();
  await page.getByText('侦察与敌情', { exact: true }).click();
  await expect(page.locator('.scout-log')).toContainText('断枷地牢');
  await expect(page.locator('.scout-log .warn').first()).toContainText('%');
  await page.screenshot({ path: 'shots/horde-rts/report4.png' });
  await page.locator('[aria-label="消息记录"]').click();
  await expect(reward).toBeVisible();
  expect(errors).toEqual([]);
});

for (const enemy of [false, true]) {
  test(`layered gates in a default campaign ${enemy ? 'colony' : 'town'} @perf`, async ({ page }) => {
    const errors = await watchErrors(page);
    await classicMap(page);
    await openGame(page, 'bastion3d', '#perf');
    console.log(await expectRealGPU(page));
    await page.click('#b-start');
    await matchStarted(page);
    const hint = page.locator('#hint button');
    if (await hint.isVisible()) await hint.click();
    const map = enemy ? MAP_PRESETS.find((m) => m.id === 'iron_canyon')?.map : DEFAULT_MAP;
    const args = `${JSON.stringify(map)},${JSON.stringify(DEFAULT_RULES)}`;
    await ev(page, `__dbg.startGame(0.6,${args});__dbg.setSpeed(0);__dbg.newGame(0.6,${enemy ? 4 : 11},${args})`);
    if (!(await ev(page, '__dbg.G.founded'))) await page.locator('#card [data-act="foundQuick"]').click();
    await ev(
      page,
      `(()=>{const d=__dbg;if(!d.G.founded)throw Error('founding failed');
  d.command({t:'deputy',level:4,on:true});
  for(let k=0;k<1600*d.SIM_HZ&&!d.G.over;k++){
    d.simStep(1/d.SIM_HZ);d.EV.clear();
    if(d.G.step%d.SIM_HZ)continue;
    const done=d.BLD.filter(b=>b.alive&&b.done);
    if(${enemy}){
      if(done.filter(b=>b.def.key==='D02').length<3)continue;
      const c=d.G.factions.find(f=>f.horde).horde.industry.line;
      // The photograph alone reveals the frozen colony. No further simulation.
      d.G.founded=false; for(const b of d.BLD)b.seen=true;
      d.camFocus(c.x,c.z);d.CAM.tdist=44;d.CAM.tyaw=-Math.PI/2;return;
    }
    if(done.filter(b=>b.def.key==='gate').length<8||done.filter(b=>b.def.wall).length<162)continue;
    d.camFocus(0,1);d.CAM.tdist=64;return;
  }
  throw Error('no layered gates');
  })()`,
    );
    await settle(page);
    await nextFrames(page, 24);
    await page.addStyleTag({ content: '#hud,#hud *{visibility:hidden!important}' });
    await page.screenshot({ path: enemy ? 'shots/horde-rts/foregate4.png' : 'shots/horde-rts/town4.png' });
    expect(errors).toEqual([]);
  });
}

test('a deputy supply depot raises both visible storage limits in normal play @perf', async ({ page }) => {
  const errors = await watchErrors(page);
  await classicMap(page);
  await openGame(page, 'bastion3d', '#perf');
  await expectRealGPU(page);
  await page.click('#b-start');
  await matchStarted(page);
  await ev(
    page,
    `(()=>{
 const d=__dbg;
 d.setSpeed(0);d.newGame(1,11,${JSON.stringify(DEFAULT_MAP)},${JSON.stringify(DEFAULT_RULES)});
 d.command({t:'deputy',level:4,on:true});
 for(let k=0;k<1400*d.SIM_HZ&&!d.G.over;k++){
 d.simStep(1/d.SIM_HZ);d.EV.clear();
 if(k%d.SIM_HZ)continue;
 const b=d.BLD.find(b=>b.alive&&b.done&&b.def.key==='warehouse');
 if(b){d.camFocus(b.x,b.z);d.CAM.tdist=32;return;}
 }
 throw Error('no completed supply depot');
 })()`,
  );
  await settle(page);
  const hint = page.locator('#hint button');
  if (await hint.isVisible()) await hint.click();
  for (const [id, cap] of [
    ['gold', '4500'],
    ['wood', '2250'],
  ]) {
    await page.locator(`#c-${id}`).hover();
    await expect(page.locator('#tip')).toContainText(cap);
  }
  await page.screenshot({ path: 'shots/horde-rts/warehouse.png' });
  expect(errors).toEqual([]);
});
