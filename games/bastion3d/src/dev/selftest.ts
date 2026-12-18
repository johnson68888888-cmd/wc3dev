// In-browser view and performance checks (#test / #test-quick); gameplay rules are Node tests (*.test.ts).

import { TAU } from '@wc3dev/core';
import { type FrameCost, frameCost } from '@wc3dev/devtools';
import { TEST_QUICK } from '../app/env.ts';
import { bossSpawned } from '../boss/boss-state.ts';
import { boss, bossView } from '../boss/boss-view.ts';
import { bldView, bView } from '../buildings/building-view.ts';
import { type Building, bDamage, placeBuilding } from '../buildings/buildings.ts';
import { placeUpdate } from '../buildings/place.ts';
import { repairTargets } from '../buildings/repair.ts';
import { wallMeshes } from '../buildings/wall-models.ts';
import { ZTYPE } from '../data/zombies.ts';
import { R } from '../fx/particles.ts';
import { presentEvents } from '../fx/present.ts';
import { SESSION } from '../hud/state.ts';
import { sel } from '../input/selection.ts';
import { CAM, camFocus } from '../render/camera.ts';
import { renderer, scale, scene } from '../render/render.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { SOL, uDamage, uSpawn } from '../units/units.ts';
import { computeFlow } from '../world/flow.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { Z, zId, zSpawn } from '../zombies/zombies.ts';
import { completeStudy, freeNear, freeNearFp, freshGame, runSim as stepSim, wallRing } from './test-fixtures.ts';

interface TestResult {
  name: string;
  ok: boolean;
  info: string;
}
declare global {
  interface Window {
    __TEST?: { pass: number; fail: number; results: TestResult[]; simMs: number; fps: FrameCost | null };
  }
}
const TR: TestResult[] = [];
function check(name: string, ok: unknown, info: unknown = ''): void {
  TR.push({ name, ok: !!ok, info: String(info) });
}
const views = (dt: number): void => {
  presentEvents();
  bView(dt);
  bossView(dt, 1);
};
const runSim = (sec: number, until?: () => boolean): boolean => stepSim(sec, until, views);
/** The view shows `b` with model `key` once it has caught up with the sim. */
function modelShown(b: Building, key: string): boolean {
  bView(0);
  const v = bldView(b);
  return v?.key === key && v.group.parent === scene;
}
// the views follow the sim: models, wall instances, fire, boss rig, selection
function viewChecks(): void {
  freshGame();
  const tw = placeBuilding('tower', ...freeNearFp('tower', 6, -6), true);
  check('模型：箭塔建成显示', modelShown(tw, 'tower'));
  command({ t: 'upgrade', id: tw.id });
  check('模型：研发中保留 1 级箭塔', modelShown(tw, 'tower'));
  completeStudy('tower');
  check('模型：升级后换成 2 级箭塔', modelShown(tw, 'tower2'));
  command({ t: 'demolish', id: tw.id });
  bView(0);
  check('模型：拆除后移除', !bldView(tw));
  wallRing('wall', 100, 100, 102, 100);
  wallRing('swall', 100, 102, 101, 102);
  runSim(0.1);
  check(
    '模型：墙实例数量',
    wallMeshes.wall.count === 3 && wallMeshes.swall.count === 2,
    `${wallMeshes.wall.count}/${wallMeshes.swall.count}`,
  );
  const h = placeBuilding('house', ...freeNearFp('house', -7, 5), true);
  bDamage(h, h.mhp * 0.75, 'chaos');
  runSim(0.1);
  check('起火：受损建筑起火', !!bldView(h)?.fire);
  command({ t: 'repair', ids: repairTargets(h).map((b) => b.id) });
  runSim(7.5);
  check('起火：修满后灭火', h.hp === h.mhp && !bldView(h)?.fire);
  const s = SOL[0];
  sel.units.add(s);
  for (const o of SOL) if (o !== s) o.alive = false;
  // a direct kill: a hurt ranger flees and rests out of a walker's reach
  uDamage(s, 1e6, 'chaos');
  runSim(0.5);
  placeUpdate();
  check('选择：阵亡士兵移出选择', !s.alive && !sel.units.has(s));
  // inside the camp's sight: fog of war hides the boss farther out
  const i = zSpawn(ZTYPE.boss, ...freeNear(15, 0), true);
  G.bossId = zId(i);
  bossSpawned();
  runSim(0.5);
  check('尸王：出现时显示模型', boss.shown && boss.root.position.x === Z.x[i]);
  zDamage(i, 1e6, 'chaos');
  runSim(4);
  check('尸王：死亡后倒下', G.bossDead && boss.act === 'die', boss.act);
}
/** Meshes in the scene graph (instanced models count once, however many copies they draw). */
function meshCount(): number {
  let n = 0;
  scene.traverse((o) => {
    if ((o as { isMesh?: boolean }).isMesh) n++;
  });
  return n;
}
// buildings are instanced per (model, material): more houses add no meshes (draw calls)
function instancingCheck(): void {
  freshGame();
  placeBuilding('house', ...freeNearFp('house', -7, 5), true);
  bView(0);
  const one = meshCount();
  for (let i = 0; i < 3; i++) placeBuilding('house', ...freeNearFp('house', 8 * i - 8, -8), true);
  bView(0);
  check('模型：建筑按模型实例化', meshCount() === one, `${one} → ${meshCount()}`);
}
export async function runTests(): Promise<void> {
  const t0 = performance.now();
  try {
    viewChecks();
    instancingCheck();
  } catch (e) {
    check('异常', false, e instanceof Error ? (e.stack ?? e.message) : e);
  }
  const simMs = performance.now() - t0;
  const fps = TEST_QUICK ? null : await perfChecks();
  const pass = TR.filter((t) => t.ok).length;
  window.__TEST = { pass, fail: TR.length - pass, results: TR, simMs, fps };
  showResults(pass, simMs);
}
/** 3000 zombies attacking a walled camp: sim step cost, then the frame interval of the running loop (the HUD's). */
async function perfChecks(): Promise<FrameCost> {
  freshGame();
  wallet(HUMAN).gold = 600;
  wallet(HUMAN).wood = 600;
  wallRing('wall', 86, 86, 106, 106, (x, z) => (x + z) % 9 === 0);
  computeFlow();
  for (let k = 0; k < 3000; k++) {
    const a = R() * TAU;
    const r = 28 + R() * 50;
    const [x, z] = freeNear(Math.cos(a) * r, Math.sin(a) * r);
    zSpawn(R() < 0.12 ? 1 : R() < 0.05 ? 2 : 0, x, z, true);
  }
  for (let k = 0; k < 8; k++) uSpawn(k % 3 ? 'ranger' : 'sniper', -3 + k, 6);
  SESSION.started = true;
  CAM.orbit = false;
  camFocus(0, 0);
  CAM.tdist = CAM.dist = 70;
  let simT = 0;
  for (let k = 0; k < 30; k++) {
    const a = performance.now();
    simStep(1 / SIM_HZ);
    simT += performance.now() - a;
  }
  check('性能：3000 只僵尸模拟一步 < 8 毫秒', simT / 30 < 8, `${(simT / 30).toFixed(2)} ms`);
  // measured on the live game loop (sim + render), at the cheapest quality step: the adaptive scaler would move it
  scale.pin(scale.quality.count - 1);
  await new Promise((r) => setTimeout(r, 1500));
  const fc = await frameCost(renderer, 40);
  const canvas = `${renderer.domElement.width}×${renderer.domElement.height}`;
  check(
    '性能：3000 只僵尸每帧间隔（模拟 + 渲染，同 HUD）< 33 毫秒',
    fc.ms < 33,
    `平均 ${fc.ms.toFixed(1)} ms（约 ${(1000 / fc.ms).toFixed(0)} fps），最慢 ${fc.max.toFixed(1)} ms，` +
      `${(fc.tris / 1e6).toFixed(1)} 百万三角面，${fc.calls} 次绘制，画布 ${canvas}`,
  );
  return fc;
}
function showResults(pass: number, simMs: number): void {
  const p = document.createElement('div');
  p.id = 'testp';
  p.textContent =
    `测试 ${pass}/${TR.length} 通过（${(simMs / 1000).toFixed(1)} 秒）\n` +
    TR.map((t) => (t.ok ? '✔ ' : '✘ ') + t.name + (t.info ? `  — ${t.info}` : '')).join('\n');
  p.style.borderColor = pass < TR.length ? '#803020' : '#2d5a2a';
  document.body.appendChild(p);
  console.log('TEST', pass, '/', TR.length, JSON.stringify(TR.filter((t) => !t.ok)));
}
