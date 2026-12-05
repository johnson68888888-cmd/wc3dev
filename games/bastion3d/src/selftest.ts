// In-browser view and performance checks (#test / #test-quick); gameplay rules are Node tests (*.test.ts).
import { TAU } from '@wc3dev/core';
import { devSnap } from '@wc3dev/devtools';
import { bossSpawned } from './boss-state.ts';
import { boss, bossView } from './boss-view.ts';
import { bldView, bView } from './building-view.ts';
import { type Building, bDamage, placeBuilding } from './buildings.ts';
import { CAM, camFocus } from './camera.ts';
import { command } from './commands.ts';
import { TEST_QUICK } from './env.ts';
import { computeFlow } from './flow.ts';
import { G } from './game-state.ts';
import { setSpeed } from './hud/actions.ts';
import { R } from './particles.ts';
import { placeUpdate } from './place.ts';
import { presentEvents } from './present.ts';
import { renderer, scene } from './render.ts';
import { repairTargets } from './repair.ts';
import { sel } from './selection.ts';
import { SIM_HZ, simStep } from './sim.ts';
import { freeNear, freeNearFp, freshGame, runSim as stepSim, wallRing } from './test-fixtures.ts';
import { SOL, uSpawn } from './units.ts';
import { wallMeshes } from './wall-models.ts';
import { Z, zDamage, zSpawn } from './zombies.ts';

interface TestResult {
  name: string;
  ok: boolean;
  info: string;
}
interface FrameCost {
  ms: number;
  max: number;
  tris: number;
  calls: number;
}
declare global {
  interface Window {
    __TEST?: { pass: number; fail: number; results: TestResult[]; simMs: number; fps: FrameCost | null };
    __view: (x: number, z: number, d?: number, yaw?: number, pitch?: number, y?: number) => void;
    __gallery: () => void;
    __shot: (name: string) => Promise<string>;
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
  bDamage(h, h.mhp * 0.75);
  runSim(0.1);
  check('起火：受损建筑起火', !!bldView(h)?.fire);
  command({ t: 'repair', ids: repairTargets(h).map((b) => b.id) });
  runSim(7.5);
  check('起火：修满后灭火', h.hp === h.mhp && !bldView(h)?.fire);
  const s = SOL[0];
  sel.units.add(s);
  s.hp = 1;
  for (const o of SOL) if (o !== s) o.alive = false;
  zSpawn(0, s.x + 0.6, s.z, true);
  runSim(6, () => !s.alive);
  placeUpdate();
  check('选择：阵亡士兵移出选择', !s.alive && !sel.units.has(s));
  const i = zSpawn(3, ...freeNear(30, 0), true);
  G.bossId = Z.id[i];
  bossSpawned();
  runSim(0.5);
  check('尸王：出现时显示模型', boss.root.visible && boss.root.position.x === Z.x[i]);
  zDamage(i, 1e6);
  runSim(4);
  check('尸王：死亡后倒下', G.bossDead && boss.root.rotation.x !== 0, boss.root.rotation.x.toFixed(2));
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
/** `draw` renders one frame (main.ts passes its renderFrame; the tests time it). */
export async function runTests(draw: (rdt: number) => void): Promise<void> {
  const t0 = performance.now();
  try {
    viewChecks();
    instancingCheck();
  } catch (e) {
    check('异常', false, e instanceof Error ? (e.stack ?? e.message) : e);
  }
  const simMs = performance.now() - t0;
  const fps = TEST_QUICK ? null : await perfChecks(draw);
  const pass = TR.filter((t) => t.ok).length;
  window.__TEST = { pass, fail: TR.length - pass, results: TR, simMs, fps };
  showResults(pass, simMs);
}
/** 3000 zombies attacking a walled camp: sim step cost, then frame cost with the GPU. */
async function perfChecks(draw: (rdt: number) => void): Promise<FrameCost> {
  freshGame();
  G.gold = 600;
  G.wood = 600;
  wallRing('wall', 86, 86, 106, 106, (x, z) => (x + z) % 9 === 0);
  computeFlow();
  for (let k = 0; k < 3000; k++) {
    const a = R() * TAU;
    const r = 28 + R() * 50;
    const [x, z] = freeNear(Math.cos(a) * r, Math.sin(a) * r);
    zSpawn(R() < 0.12 ? 1 : R() < 0.05 ? 2 : 0, x, z, true);
  }
  for (let k = 0; k < 8; k++) uSpawn(k % 3 ? 'ranger' : 'sniper', -3 + k, 6);
  G.started = true;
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
  await new Promise((r) => setTimeout(r, 300));
  const fc = await measureFrameCost(40, draw);
  const canvas = `${renderer.domElement.width}×${renderer.domElement.height}`;
  check(
    '性能：3000 只僵尸每帧渲染耗时（含 GPU）< 33 毫秒',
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
/** Waits until the GPU has finished the submitted work (WebGPU queue, or gl.finish on the WebGL 2 backend). */
async function gpuIdle(): Promise<void> {
  const b = renderer.backend as { device?: GPUDevice; gl?: WebGL2RenderingContext };
  if (b.device) await b.device.queue.onSubmittedWorkDone();
  else b.gl?.finish();
}
/** Frame cost including GPU work: render, then wait for the GPU to finish. */
async function measureFrameCost(frames: number, draw: (rdt: number) => void): Promise<FrameCost> {
  const ts: number[] = [];
  let tris = 0;
  let calls = 0;
  for (let k = 0; k < frames; k++) {
    const a = performance.now();
    draw(1 / 60);
    await gpuIdle();
    ts.push(performance.now() - a);
    tris = renderer.info.render.triangles;
    calls = renderer.info.render.drawCalls;
  }
  const t = ts.slice(5);
  return { ms: t.reduce((x, y) => x + y, 0) / t.length, max: Math.max(...t), tris, calls };
}

// ---------------------------------------------------------------- dev gallery (console): __gallery(); await __shot('name')
// Lays every building, soldier and zombie variant out near the camp, pauses the game and fixes the camera.
window.__view = (x, z, d = 22, yaw = 0.25, pitch = 0.75, y = 0.5): void => {
  CAM.fix = {
    pos: [x + Math.sin(yaw) * Math.cos(pitch) * d, y + Math.sin(pitch) * d, z + Math.cos(yaw) * Math.cos(pitch) * d],
    at: [x, y, z],
  };
};
window.__gallery = (): void => {
  if (!G.started) document.getElementById('b-start')?.click();
  setSpeed(0);
  for (const [k, x, z] of [
    ['house', -9, 6],
    ['saw', -5, 6],
    ['tower', -1.5, 6],
    ['ballista', 2, 6],
    ['barracks', 6, 6],
  ] as const)
    placeBuilding(k, x, z, true);
  for (let i = 0; i < 4; i++) {
    placeBuilding('wall', -9 + i, 10, true);
    placeBuilding('swall', -5 + i, 10, true);
  }
  (['ranger', 'sniper', 'ranger', 'sniper'] as const).forEach((k, i) => {
    const s = uSpawn(k, -0.5 + i * 1.1, 11);
    s.yaw = 0.25;
  });
  [
    [0, 0.2],
    [0, 0.8],
    [1, 0.3],
    [2, 0.3],
    [0, 0.2],
    [1, 0.4],
  ].forEach(([t, vr], i) => {
    if (t !== 0 && t !== 1 && t !== 2) return;
    zSpawn(t, 4.5 + i * 1.4, 11, false, 0);
    const j = Z.n - 1;
    Z.vr[j] = vr;
    Z.yaw[j] = Z.pyaw[j] = 0.25;
  });
  window.__view(-1, 7, 24);
};
window.__shot = (name: string): Promise<string> => devSnap(renderer.domElement, name);
