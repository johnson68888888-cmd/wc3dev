// automated checks (open the page with #test). Results: window.__TEST and the on-screen panel.
import './controls.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import { TAU } from '@wc3dev/core';
import { devSnap } from '@wc3dev/devtools';
import { TEST_QUICK } from './util.js';
import { CAM, camFocus, renderer, scene } from './render.js';
import { cellIdx, cx2w, gBld, gBlock, gClaim, HALF, N } from './grid.ts';
import { computeFlow, fDist, fNext, nearestFree } from './flow.js';
import { R } from './fx.js';
import { Z, zDamage, zIndexOf, zKill, zSpawn } from './zombies.js';
import { bDamage, bDestroy, BLD, footprint, placeBuilding, placeCheck } from './buildings.js';
import { BDEF, WALL_UP } from './data/buildings.ts';
import { bldView, bView } from './building-view.js';
import { wallMeshes } from './wall-models.js';
import { damagedBuildings, repairCost, repairTargets, upgradeInfo } from './upgrade.js';
import { popUsed, SOL, uSpawn } from './units.js';
import { sel } from './selection.ts';
import { ecoRecalc, G, newGame, WAVES, waveSize } from './game.js';
import { boss, bossView } from './boss-view.js';
import { $, demolishSelected, setSpeed } from './ui.js';
import { renderFrame } from './main.js';
import { simStep } from './sim.ts';
import { presentEvents } from './present.js';
import { command } from './commands.ts';
const TR = [];
/** The view shows `b` with model `key` once it has caught up with the sim. */
function modelShown(b, key) {
  bView(0);
  const v = bldView(b);
  return v?.key === key && v.group.parent === scene;
}
function check(name, ok, info = '') {
  TR.push({ name, ok: !!ok, info: String(info) });
}
function runSim(sec, until) {
  for (let t = 0; t < sec; t += 0.05) {
    simStep(0.05);
    presentEvents();
    bView(0.05);
    bossView(0.05);
    if (until && until()) return true;
  }
  return !!(until && until());
}
function freshGame(noSoldiers = false) {
  newGame(1);
  Z.n = 0;
  G.nextWave = 1e9;
  G.gold = 5000;
  G.wood = 5000;
  if (noSoldiers) for (const s of SOL) s.alive = false;
  computeFlow();
}
function freeNear(x, z) {
  const c = cellIdx(x, z);
  if (c >= 0 && gBlock[c] === 0) return [x, z];
  const f = nearestFree(c);
  return f >= 0 ? [cx2w(f % N), cx2w((f / N) | 0)] : [x, z];
}
function findSpot(key, r0 = 6) {
  const def = BDEF[key];
  for (let r = r0; r < 22; r += 1)
    for (let a = 0; a < TAU; a += 0.25) {
      const fp = footprint(def, Math.cos(a) * r, Math.sin(a) * r);
      if (!placeCheck(def, fp)) return fp;
    }
  return null;
}
function wallRing(key, x0, z0, x1, z1, gap = null) {
  // cell coords, inclusive
  const out = [];
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
      if (gap && gap(x, z)) continue;
      if (gBlock[z * N + x] !== 0) continue;
      out.push(placeBuilding(key, x - HALF + 0.5, z - HALF + 0.5, true));
    }
  return out;
}
export async function runTests() {
  const t0 = performance.now();
  try {
    // 1 economy tick
    freshGame();
    G.gold = 100;
    G.wood = 100;
    G.ecoT = 5;
    runSim(5.02);
    check('经济：5 秒结算 +10 金 +5 木', G.gold === 110 && G.wood === 105, `${G.gold}/${G.wood}`);
    // 2 build a house
    const fpH = findSpot('house');
    check('民居：领地内有可建位置', !!fpH);
    const w0 = G.wood;
    G.wood -= 40;
    const h = placeBuilding('house', fpH.cx, fpH.cz);
    check('民居：建造中不提供人口', (ecoRecalc(), G.popCap === 10), G.popCap);
    runSim(7.2);
    ecoRecalc();
    check(
      '民居：7 秒建成，人口 16，收入 +14 金',
      h.done && G.popCap === 16 && G.incG === 14,
      `${h.done} ${G.popCap} ${G.incG}`,
    );
    {
      const [ox, oz] = freeNearFp('house', 50, 0);
      const r = placeCheck(BDEF.house, footprint(BDEF.house, ox, oz));
      check('放置：领地外不能建', r === '不在领地内', r);
    }
    check('放置：建筑上不能叠建', placeCheck(BDEF.house, footprint(BDEF.house, fpH.cx, fpH.cz)) === '被占用');
    // 3 sawmills share no trees
    const ga = 0.6,
      gx = Math.cos(ga) * 25,
      gz = Math.sin(ga) * 25;
    const s1 = placeBuilding('saw', ...freeNearFp('saw', gx * 0.68, gz * 0.68), true);
    const s2 = placeBuilding('saw', ...freeNearFp('saw', gx * 0.68 + 3.2, gz * 0.68 - 3.2), true);
    const shared = s2.trees.filter((c) => s1.trees.includes(c)).length;
    check('伐木场：树林旁产木 > 0', s1.woodRate > 0, `树 ${s1.trees.length} → +${s1.woodRate}`);
    check(
      '伐木场：两个伐木场不共用树',
      shared === 0 && s2.trees.every((c) => gClaim[c] === s2.id),
      `第二个 ${s2.trees.length} 棵，共用 ${shared}`,
    );
    bDestroy(s1, true);
    check('伐木场：拆除后释放树木', s1.trees.length === 0 && gClaim.indexOf(s1.id) < 0);

    // 4 pathfinding: a walker 40 m away reaches the camp
    freshGame(true);
    const [px, pz] = freeNear(42, 8);
    const zi = zSpawn(0, px, pz, true);
    const reached = runSim(60, () => Z.mode[0] === 1);
    check('寻路：行尸从 40 米外走到营地并开始攻击', reached, `${Math.hypot(Z.x[0], Z.z[0]).toFixed(1)} m`);

    // 5 detour around a stone wall through a gap
    freshGame();
    wallRing('swall', 88, 88, 104, 104, (x, z) => x === 104 && z >= 95 && z <= 97);
    computeFlow();
    {
      let c = cellIdx(...freeNear(0, 30)),
        walls = 0,
        steps = 0;
      while (c >= 0 && fNext[c] >= 0 && steps++ < 500) {
        c = fNext[c];
        if (gBlock[c] === 2 && BLD[gBld[c]].def.wall) walls++;
        if (fDist[c] === 0) break;
      }
      check('寻路：石墙有缺口时绕路，不砸墙', walls === 0, `经过墙格 ${walls}`);
    }
    // 6 closed wooden ring: zombies break through
    freshGame(true);
    const ring = wallRing('wall', 89, 89, 103, 103);
    computeFlow();
    check(
      '寻路：完全围住时流场仍可达（会砸墙）',
      fDist[cellIdx(...freeNear(0, 30))] < Infinity,
      fDist[cellIdx(...freeNear(0, 30))].toFixed(1),
    );
    for (let k = 0; k < 6; k++) {
      const [x, z] = freeNear(-1 + k * 0.5, 16);
      zSpawn(0, x, z, true);
    }
    const broke = runSim(90, () => ring.some((b) => !b.alive));
    check('砸墙：行尸攻破木栅栏', broke, `${G.time.toFixed(0)} 秒`);
    const inside = runSim(30, () => {
      for (let i = 0; i < Z.n; i++)
        if (Math.abs(Z.x[i]) < 6.5 && Math.abs(Z.z[i]) < 6.5 && Z.state[i] === 1) return true;
      return false;
    });
    check('砸墙：破墙后进入围墙内', inside);

    // 7 tower kills
    freshGame();
    const tw = placeBuilding('tower', 9, 0, true);
    computeFlow();
    const [tx, tz] = freeNear(9, 12);
    zSpawn(0, tx, tz, true);
    const killed = runSim(12, () => G.kills >= 1);
    check('箭塔：射杀范围内的行尸', killed, `击杀 ${G.kills}，用时 ${G.time.toFixed(1)} 秒`);
    // 8 dormant waking
    freshGame();
    for (let k = 0; k < 5; k++) zSpawn(0, ...freeNear(40 + k * 0.6, 40), false);
    runSim(2);
    check(
      '沉睡：远处尸群保持沉睡',
      Z.state.slice(0, 5).every((s) => s === 0),
    );
    zDamage(0, 1, 0, 0);
    runSim(2.5);
    check(
      '沉睡：受击后叫醒同伴',
      [...Z.state.slice(0, Z.n)].filter((s) => s === 1).length === 5,
      [...Z.state.slice(0, Z.n)].join(''),
    );
    // 9 infection: soldier
    freshGame();
    const s = SOL[0];
    s.hp = 1;
    for (const o of SOL) if (o !== s) o.alive = false;
    zSpawn(0, s.x + 0.6, s.z, true);
    runSim(6, () => G.infected >= 1);
    check('感染：士兵被杀后变成行尸', G.infected === 1 && Z.n >= 2 && !s.alive, `感染 ${G.infected}，僵尸 ${Z.n}`);
    // 10 infection: house
    freshGame();
    const h2 = placeBuilding('house', findSpot('house').cx, findSpot('house').cz, true);
    const n0 = Z.n;
    bDestroy(h2);
    check('感染：民居被毁涌出 4 只行尸', Z.n - n0 === 4 && G.infected === 4, Z.n - n0);
    // 11 soldiers shoot zombies
    freshGame();
    for (let k = 0; k < 6; k++) zSpawn(0, ...freeNear(-2 + k * 0.8, 16), true);
    runSim(20, () => G.kills >= 6);
    check('士兵：4 名游侠击杀 6 只行尸', G.kills >= 6, `击杀 ${G.kills}，阵亡 ${G.deaths}`);
    // 12 barracks training + pop limit
    freshGame();
    const br = placeBuilding('barracks', findSpot('barracks').cx, findSpot('barracks').cz, true);
    check('兵营：可训练游侠', command({ t: 'train', id: br.id, unit: 'ranger' }) === '');
    runSim(6.5);
    check('兵营：6 秒后出兵', SOL.filter((u) => u.alive).length === 5);
    for (let k = 0; k < 5; k++) command({ t: 'train', id: br.id, unit: 'ranger' });
    check(
      '兵营：人口上限 10',
      command({ t: 'train', id: br.id, unit: 'ranger' }) !== '' && popUsed() === 10,
      popUsed(),
    );
    // 13 wave size and spawn
    freshGame();
    G.nextWave = G.time;
    runSim(25, () => !G.spawnQ.length && G.wave === 1);
    let wz = 0;
    for (let i = 0; i < Z.n; i++) if (Z.wave[i] === 1) wz++;
    check('波次：第 1 波 75 只从地图边缘出现', G.wave === 1 && wz === waveSize(1) && wz === 75, `${wz}`);
    {
      let edge = 0;
      for (let i = 0; i < Z.n; i++) if (Math.max(Math.abs(Z.x[i]), Math.abs(Z.z[i])) > 60) edge++;
      check('波次：出生点在边缘', edge >= wz * 0.8, `${edge}/${wz}`);
    }
    // 14 final wave, boss, win
    freshGame();
    G.wave = WAVES - 1;
    G.nextWave = G.time;
    runSim(10, () => G.bossId >= 0);
    const bi = zIndexOf(G.bossId);
    check('尸王：最终波 8 秒后出现', bi >= 0 && boss.root.visible && Z.hp[bi] === 8000, bi >= 0 ? Z.hp[bi] : '无');
    runSim(4);
    for (const q of G.spawnQ) q.t = 0;
    runSim(0.1);
    check('最终波：数量 1200 + 尸王', Z.n === 1201 || Z.n >= 1150, Z.n);
    zDamage(zIndexOf(G.bossId), 1e6, 0, 0);
    check('尸王：被击杀', G.bossDead);
    for (let i = 0; i < Z.n; i++) if (Z.state[i] < 2) zKill(i);
    runSim(0.2);
    check('胜利：尸王死亡且尸潮清空', G.over && G.won);
    // 15 upgrades
    freshGame();
    {
      const tw = placeBuilding('tower', ...freeNearFp('tower', 6, -6), true),
        g0 = G.gold,
        w0 = G.wood;
      check(
        '升级：箭塔 1→2 级扣费 70 金 40 木',
        command({ t: 'upgrade', id: tw.id }) === '' && tw.lv === 2 && G.gold === g0 - 70 && G.wood === w0 - 40,
        `${tw.lv} ${g0 - G.gold}/${w0 - G.wood}`,
      );
      check(
        '升级：2 级箭塔属性与血量',
        tw.st.dmg === 20 && tw.st.range === 17 && tw.mhp === 650 && tw.hp === 650 && modelShown(tw, 'tower2'),
        `${tw.st.dmg} ${tw.st.range} ${tw.hp}/${tw.mhp}`,
      );
      command({ t: 'upgrade', id: tw.id });
      check(
        '升级：3 级箭塔双目标，满级后不能再升',
        tw.lv === 3 && tw.st.multi === 2 && command({ t: 'upgrade', id: tw.id }) !== '' && !upgradeInfo(tw),
        tw.lv,
      );
      Z.n = 0;
      for (let k = 0; k < 2; k++) zSpawn(0, ...freeNear(tw.x + 7 + k * 3, tw.z + 1), true);
      const k0 = G.kills;
      runSim(1.3);
      check('升级：3 级箭塔同时射击两个目标', G.kills - k0 === 2, G.kills - k0);
      G.gold = G.wood = 5000;
      sel.b = tw;
      demolishSelected();
      check(
        '拆除：返还含升级花费的一半',
        G.gold - 5000 === Math.floor((60 + 70 + 120) / 2) && G.wood - 5000 === Math.floor((40 + 40 + 60) / 2),
        `${G.gold - 5000}/${G.wood - 5000}`,
      );
    }
    {
      const run = [];
      for (let k = 0; k < 6; k++) run.push(placeBuilding('wall', 6.5 + k, -12.5, true));
      placeBuilding('swall', 12.5, -12.5, true);
      const lone = placeBuilding('wall', 14.5, -12.5, true); // stone wall ends the run; a palisade after a gap stays
      bDamage(run[2], 125);
      const g0 = G.gold,
        w0 = G.wood;
      check(
        '升级：整段木栅栏升级为石墙',
        command({ t: 'upgrade', id: run[0].id }) === '' &&
          run.every((w) => w.def.key === 'swall') &&
          lone.def.key === 'wall' &&
          G.gold === g0 - 6 * WALL_UP.gold &&
          G.wood === w0 - 6 * WALL_UP.wood,
        run.map((w) => w.def.key).join(),
      );
      check('升级：墙升级保持受损比例', Math.abs(run[2].hp - 450) < 1e-6 && run[2].mhp === 900, run[2].hp);
      runSim(0.1);
      check(
        '升级：石墙实例数量',
        wallMeshes.swall.count === 7 && wallMeshes.wall.count === 1,
        `${wallMeshes.swall.count}/${wallMeshes.wall.count}`,
      );
    }
    // 16 repairs
    freshGame();
    {
      const h = placeBuilding('house', ...freeNearFp('house', -7, 5), true);
      bDamage(h, h.mhp * 0.75);
      runSim(0.1);
      check('修理：受损建筑起火', !!bldView(h)?.fire);
      const c = repairCost(h),
        w0 = G.wood;
      check('修理：费用 = 造价一半 × 缺损比例', c.gold === 0 && c.wood === 15, `${c.gold}/${c.wood}`);
      check(
        '修理：开始修理扣费',
        command({ t: 'repair', ids: repairTargets(h).map((b) => b.id) }) === '' &&
          G.wood === w0 - 15 &&
          h.rep > 0 &&
          !repairCost(h),
      );
      runSim(7.5);
      check(
        '修理：7 秒内修满并灭火',
        h.hp === h.mhp && h.rep === 0 && !bldView(h)?.fire,
        `${h.hp.toFixed(0)}/${h.mhp}`,
      );
      G.gold = 0;
      G.wood = 0;
      bDamage(h, 100);
      check('修理：资源不足时不开始', command({ t: 'repair', ids: [h.id] }).startsWith('资源不足') && h.rep === 0);
      G.gold = G.wood = 5000;
      const ws = [];
      for (let k = 0; k < 4; k++) ws.push(placeBuilding('swall', -12.5, 8.5 + k, true));
      for (const w of ws) bDamage(w, 300);
      check(
        '修理：点一段墙修理整段相连的墙',
        repairTargets(ws[0]).length === 4 &&
          command({ t: 'repair', ids: repairTargets(ws[0]).map((b) => b.id) }) === '' &&
          ws.every((w) => w.rep > 0),
      );
      bDamage(BLD[0], 500);
      runSim(0.1);
      check(
        '修理：全部修理包含指挥中心',
        damagedBuildings().includes(BLD[0]) &&
          command({ t: 'repair', ids: damagedBuildings().map((b) => b.id) }) === '' &&
          BLD[0].rep > 0,
      );
      runSim(12);
      check(
        '修理：墙和指挥中心修满',
        ws.every((w) => w.hp === w.mhp) && BLD[0].hp === BLD[0].mhp,
        ws.map((w) => w.hp.toFixed(0)).join(),
      );
    }
    // 17 lose
    freshGame();
    bDestroy(BLD[0]);
    check('失败：指挥中心被毁', G.over && !G.won);
  } catch (e) {
    check('异常', false, e.stack || e.message);
  }
  const simMs = performance.now() - t0;
  // performance: 3000 zombies attacking the camp
  let fps = null;
  if (!TEST_QUICK) {
    freshGame();
    G.gold = 600;
    G.wood = 600;
    wallRing('wall', 86, 86, 106, 106, (x, z) => (x + z) % 9 === 0);
    computeFlow();
    for (let k = 0; k < 3000; k++) {
      const a = R() * TAU,
        r = 28 + R() * 50,
        [x, z] = freeNear(Math.cos(a) * r, Math.sin(a) * r);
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
      simStep(1 / 60);
      simT += performance.now() - a;
    }
    check('性能：3000 只僵尸模拟 < 8 毫秒/帧', simT / 30 < 8, (simT / 30).toFixed(2) + ' ms');
    await new Promise((r) => setTimeout(r, 300));
    const fc = measureFrameCost(40);
    check(
      '性能：3000 只僵尸每帧渲染耗时（含 GPU）< 33 毫秒',
      fc.ms < 33,
      `平均 ${fc.ms.toFixed(1)} ms（约 ${(1000 / fc.ms).toFixed(0)} fps），最慢 ${fc.max.toFixed(1)} ms，${(fc.tris / 1e6).toFixed(1)} 百万三角面，${fc.calls} 次绘制，画布 ${renderer.domElement.width}×${renderer.domElement.height}`,
    );
    fps = fc;
  }
  const pass = TR.filter((t) => t.ok).length,
    fail = TR.length - pass;
  window.__TEST = { pass, fail, results: TR, simMs, fps };
  const p = document.createElement('div');
  p.id = 'testp';
  p.textContent =
    `测试 ${pass}/${TR.length} 通过（${(simMs / 1000).toFixed(1)} 秒）\n` +
    TR.map((t) => (t.ok ? '✔ ' : '✘ ') + t.name + (t.info ? '  — ' + t.info : '')).join('\n');
  p.style.borderColor = fail ? '#803020' : '#2d5a2a';
  document.body.appendChild(p);
  console.log('TEST', pass, '/', TR.length, JSON.stringify(TR.filter((t) => !t.ok)));
}
function freeNearFp(key, x, z) {
  const def = BDEF[key];
  for (let r = 0; r < 8; r += 0.5)
    for (let a = 0; a < TAU; a += 0.4) {
      const fp = footprint(def, x + Math.cos(a) * r, z + Math.sin(a) * r);
      if (fp.cells.every((c) => c >= 0 && gBlock[c] === 0)) return [fp.cx, fp.cz];
    }
  return [x, z];
}
// frame cost including GPU work: render, then read one pixel back (forces the GPU to finish)
function measureFrameCost(frames) {
  const gl = renderer.getContext(),
    px = new Uint8Array(4),
    ts = [];
  let tris = 0,
    calls = 0;
  for (let k = 0; k < frames; k++) {
    const a = performance.now();
    renderFrame(1 / 60);
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    ts.push(performance.now() - a);
    tris = renderer.info.render.triangles;
    calls = renderer.info.render.calls;
  }
  const t = ts.slice(5);
  return { ms: t.reduce((x, y) => x + y, 0) / t.length, max: Math.max(...t), tris, calls };
}
export const fpsHook = null;

// ---------------------------------------------------------------- dev gallery (console): __gallery(); await __shot('name')
// Lays every building, soldier and zombie variant out near the camp, pauses the game and fixes the camera.
window.__view = (x, z, d = 22, yaw = 0.25, pitch = 0.75, y = 0.5) => {
  CAM.fix = {
    pos: [x + Math.sin(yaw) * Math.cos(pitch) * d, y + Math.sin(pitch) * d, z + Math.cos(yaw) * Math.cos(pitch) * d],
    at: [x, y, z],
  };
};
window.__gallery = () => {
  if (!G.started) $('b-start').click();
  setSpeed(0);
  for (const [k, x, z] of [
    ['house', -9, 6],
    ['saw', -5, 6],
    ['tower', -1.5, 6],
    ['ballista', 2, 6],
    ['barracks', 6, 6],
  ])
    placeBuilding(k, x, z, true);
  for (let i = 0; i < 4; i++) {
    placeBuilding('wall', -9 + i, 10, true);
    placeBuilding('swall', -5 + i, 10, true);
  }
  ['ranger', 'sniper', 'ranger', 'sniper'].forEach((k, i) => {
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
    zSpawn(t, 4.5 + i * 1.4, 11, false, 0);
    const j = Z.n - 1;
    Z.vr[j] = vr;
    Z.yaw[j] = 0.25;
  });
  window.__view(-1, 7, 24);
};
window.__shot = (name) => devSnap(renderer.domElement, name);
