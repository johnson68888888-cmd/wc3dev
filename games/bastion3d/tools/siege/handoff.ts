// Separate from the timed draw trial. Restore the same battle and change authority while it is moving.
import type { Page } from '@playwright/test';
import type { Save } from '../../src/save/save.ts';

async function switchMidFight({ payload, speed, main }: { payload: string; speed: number; main: boolean }) {
  const d = window.__dbg;
  const start = d.unpackBinary<Save>(Uint8Array.fromBase64(payload));
  if (!start) throw Error('Missing start');
  d.loadGame(start, { owned: true });
  d.battle.configure('main');
  d.culling.configure('auto');
  d.G.nextWave = d.G.time + 600;
  d.sel.units.clear();
  for (const s of d.SOL.filter((s) => s.alive)) d.sel.units.add(s);
  d.camFocus(d.G.campX, d.G.campZ + 19);
  d.CAM.dist = d.CAM.tdist = 180;
  d.CAM.yaw = d.CAM.tyaw = 0;
  const frame = () => new Promise<number>((r) => requestAnimationFrame(() => r(performance.now())));
  const step = d.G.step;
  d.setSpeed(speed);
  const since = performance.now();
  while (d.G.step < step + 15 && performance.now() - since < 12000) await frame();
  if (d.G.step <= step) throw Error('Combat failed to start');
  const at = d.G.step;
  const t = performance.now();
  if (!main) d.battle.configure('worker');
  let stamp = t;
  let worst = 0;
  while (!main && d.battle.info().phase !== 'running') {
    if (stamp - t > 16000 || d.battle.info().phase === 'failed')
      throw Error(d.battle.info().reason || 'Worker timeout');
    const next = await frame();
    worst = Math.max(worst, next - stamp);
    stamp = next;
  }
  const stats = d.battle.info();
  if (!main && stats.rounds !== 1) throw Error('More than one handoff');
  return {
    speed,
    steps: d.G.step - at,
    worst,
    ms: stamp - t,
    copy: stats.copy,
    verify: stats.verify,
    verifyMax: stats.verifyMax,
    barrier: stats.switchMs,
  };
}

async function orderTest() {
  const d = window.__dbg;
  const frame = () => new Promise<number>((r) => requestAnimationFrame(() => r(performance.now())));
  const orders: Awaited<ReturnType<typeof move>>[] = [];
  const troop = d.SOL.filter((s) => s.alive);
  const ids = troop.map((s) => s.id);
  if (!ids.length) throw Error('Command test needs live soldiers');
  async function move(x: number, z: number) {
    for (let j = 0; j < 12; j++) await frame();
    const n = d.CMD.log.length;
    const step = d.G.step;
    const t = performance.now();
    const why = d.command({ t: 'order', kind: 'move', x, z, ids });
    if (why) throw Error(why);
    const ms = performance.now() - t;
    let frames = 0;
    let stamp = t;
    let worst = 0;
    do {
      const next = await frame();
      worst = Math.max(worst, next - stamp);
      stamp = next;
      frames++;
      if (next - t > 8000) throw Error('No command acknowledgement');
    } while (d.CMD.log.length === n);
    const c = d.CMD.log[n].cmd;
    if (c.t !== 'order' || c.ids.length !== ids.length || c.x !== x || c.z !== z) throw Error('Order changed');
    return { soldiers: ids.length, step, x, z, ms, response: stamp - t, frames, worst };
  }
  for (const [x, z] of [
    [24, -13],
    [-175, 174],
    [20, -19],
  ])
    orders.push(await move(x, z));
  d.setSpeed(0);
  await frame();
  const log = d.battle.info();
  if (log.phase === 'failed' || log.errors) throw Error(log.reason || 'Order failed');
  const [save, replay] = await Promise.all([d.battle.save(), d.battle.replay()]);
  if (!save || !replay) throw Error('Worker lost save or replay');
  const selected = troop.filter((s) => s.alive && d.sel.units.has(s) && d.SOL[s.slot] === s).length;
  if (!selected) throw Error('Lost the selection');
  d.loadGame(save, { owned: true });
  d.battle.configure('main');
  const hash = d.stateHash();
  if (replay.hash !== hash || d.CMD.log.length !== replay.log.length) throw Error('Worker state mismatch');
  return { orders, selected, hash };
}

type Trial = { switching: Awaited<ReturnType<typeof switchMidFight>>; result: Awaited<ReturnType<typeof orderTest>> };
export async function checkOrders(page: Page, bytes: Uint8Array, main: boolean): Promise<Trial[]> {
  const trials: Trial[] = [];
  const payload = Buffer.from(bytes).toString('base64');
  for (const speed of [1, 3]) {
    const switching = await page.evaluate(switchMidFight, { payload, speed, main });
    console.table([switching]);
    const result = await page.evaluate(orderTest);
    console.table(result.orders);
    trials.push({ switching, result });
  }
  return trials;
}
