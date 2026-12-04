// game state, economy, dormant clusters, waves, boss AI, win / lose, new game.
import './units.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import { angDiff, rng, smooth, TAU } from '@wc3dev/core';
import { TEST } from './util.js';
import { camShake } from './render.js';
import { blockedAt, cellIdx, cx2w, gBld, gBlock, gClaim, HALF, inMap, N, NN, WORLD_SEED } from './world.js';
import { computeFlow, fDist, FLOW, fNext } from './flow.js';
import { makeBoss } from './models.js';
import { emit, FX, fxCrack, fxDebris, fxDust, fxFlash, fxShock, fxSparks, projs, R, Snd } from './fx.js';
import { seedSim, SR } from './sim-rng.ts';
import { distToCell, inView, Z, zEach, zIndexOf, zClear, zSpawn, ZT } from './zombies.js';
import { bDamage, bDestroy, BLD, placeBuilding, territoryUpdate, wallsRebuild } from './buildings.js';
import { SOL, uClear, uDamage, uSpawn } from './units.js';
import { msg, showEnd } from './ui.js';
export const G = {
  started: false,
  over: false,
  won: false,
  time: 0,
  step: 0,
  seed: 1,
  speed: 1,
  diff: 1,
  gold: 0,
  wood: 0,
  popCap: 0,
  incG: 0,
  incW: 0,
  ecoT: 5,
  dirtyEco: true,
  wave: 0,
  nextWave: 180,
  kills: 0,
  deaths: 0,
  infected: 0,
  warned: false,
  lastInfMsg: -99,
  spawnQ: [],
  bossId: -1,
  bossDead: false,
  finalSpawned: false,
};
export const WAVES = 9,
  FIRST_WAVE = 180,
  WAVE_GAP = 150;
export function waveSize(k) {
  return Math.round((k >= WAVES ? 1200 : 40 + 35 * k) * G.diff);
}

export function ecoRecalc() {
  let g = 0,
    w = 0,
    pop = 0;
  for (const b of BLD) {
    if (!b.alive || !b.done) continue;
    g += b.def.ig || 0;
    w += b.def.iw || 0;
    pop += b.def.pop || 0;
    if (b.def.key === 'saw') w += b.woodRate;
  }
  G.incG = g;
  G.incW = w;
  G.popCap = pop;
  G.dirtyEco = false;
}

// ---------------------------------------------------------------- spawning helpers
function freeCellsWhere(pred) {
  const out = [];
  for (let c = 0; c < NN; c++)
    if (gBlock[c] === 0 && fDist[c] < Infinity && pred(cx2w(c % N), cx2w((c / N) | 0))) out.push(c);
  return out;
}
function spawnDormant(r) {
  const cand = freeCellsWhere((x, z) => {
    const d = Math.hypot(x, z);
    return d > 38 && d < 92;
  });
  const centers = [];
  for (let k = 0; k < 600 && centers.length < 45; k++) {
    const c = cand[Math.floor(r() * cand.length)];
    if (c === undefined) break;
    const x = cx2w(c % N),
      z = cx2w((c / N) | 0);
    if (centers.some(([a, b]) => Math.hypot(a - x, b - z) < 11)) continue;
    centers.push([x, z]);
  }
  let n = 0;
  for (const [x, z] of centers) {
    const d = Math.hypot(x, z),
      cnt = Math.round((5 + r() * 8 + d * 0.08) * Math.sqrt(G.diff));
    for (let i = 0; i < cnt; i++) {
      const a = r() * TAU,
        rr = Math.sqrt(r()) * 3.2,
        px = x + Math.cos(a) * rr,
        pz = z + Math.sin(a) * rr;
      if (blockedAt(px, pz)) continue;
      const type = d > 60 && r() < 0.08 ? 2 : r() < 0.1 ? 1 : 0;
      zSpawn(type, px, pz, false);
      n++;
    }
  }
  return n;
}
const SIDES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
let sideCells = null;
function computeSideCells() {
  sideCells = SIDES.map(([sx, sz]) =>
    freeCellsWhere((x, z) => {
      const along = x * sx + z * sz,
        across = Math.abs(x * sz - z * sx);
      return along > 76 && along < 93 && across < 70;
    }),
  );
  for (let k = 0; k < 4; k++)
    if (!sideCells[k].length) sideCells[k] = freeCellsWhere((x, z) => Math.max(Math.abs(x), Math.abs(z)) > 70);
}
function startWave(k) {
  computeSideCells();
  const total = waveSize(k),
    sides = k >= WAVES ? [0, 1, 2, 3] : k >= 5 ? pickSides(2) : pickSides(1);
  const runnerF = k >= 2 ? 0.12 + 0.02 * k : 0,
    fatF = k >= 4 ? 0.04 + 0.012 * k : 0;
  for (let i = 0; i < total; i++) {
    const side = sides[i % sides.length],
      u = SR.waves();
    const type = u < fatF ? 2 : u < fatF + runnerF ? 1 : 0;
    G.spawnQ.push({ side, type, t: G.time + (i / total) * (k >= WAVES ? 35 : 12 + k * 1.5) });
  }
  G.spawnQ.sort((a, b) => a.t - b.t);
  if (k >= WAVES) {
    G.finalSpawned = true;
    G.bossSpawnT = G.time + 8;
    G.bossSide = sides[Math.floor(SR.waves() * 4)];
  }
  const names = ['东', '西', '南', '北'];
  msg(
    k >= WAVES
      ? `最终尸潮！四面八方 ${total} 只僵尸，尸王亲临！`
      : `第 ${k} 波尸潮从${sides.map((s) => names[s]).join('、')}面来袭（${total} 只）`,
    'warn',
  );
  Snd.horn();
  camShake(0.15);
}
function pickSides(n) {
  const a = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(SR.waves() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}
function spawnFromQueue() {
  while (G.spawnQ.length && G.spawnQ[0].t <= G.time) {
    const q = G.spawnQ.shift(),
      cells = sideCells[q.side];
    if (!cells.length) continue;
    const c = cells[Math.floor(SR.waves() * cells.length)];
    zSpawn(q.type, cx2w(c % N) + (SR.waves() - 0.5) * 0.8, cx2w((c / N) | 0) + (SR.waves() - 0.5) * 0.8, true, G.wave);
  }
  if (G.bossSpawnT && G.time >= G.bossSpawnT && G.bossId < 0) {
    G.bossSpawnT = 0;
    const cells = sideCells[G.bossSide],
      c = cells[Math.floor(SR.waves() * cells.length)];
    const i = zSpawn(3, cx2w(c % N), cx2w((c / N) | 0), true, WAVES);
    G.bossId = Z.id[i];
    boss.root.visible = true;
    boss.play('roar');
    bossS.roarT = 0;
    bossS.sink = 0;
    document.getElementById('bossbar').hidden = false;
    msg('尸王出现了！', 'warn');
  }
}

// ---------------------------------------------------------------- boss
const bossS = { roarT: 0, sink: 0, atkCd: 0, x: 0, z: 0, deadT: 0 };
export const boss = makeBoss({
  step(p) {
    fxDust(p.x, p.z, 8, 1.6, 0.9);
    Snd.thump(0.5);
    if (inView(p.x, 1, p.z, 3)) camShake(0.12);
  },
  impact(p) {
    fxCrack(p.x, p.z, 1);
    fxShock(p.x, p.z, 9, true);
    fxDebris(p.x, p.z, 18, 7, 0.16);
    fxDust(p.x, p.z, 50, 4, 1.3, 2);
    fxSparks(p.x, 0.3, p.z, 30, 7);
    fxFlash(p.x, 1.5, p.z, 60);
    Snd.slam();
    camShake(0.7);
    const R2 = 3.8;
    for (const b of BLD) {
      if (!b.alive) continue;
      const h = b.def.w / 2,
        dx = Math.max(Math.abs(p.x - b.x) - h, 0),
        dz = Math.max(Math.abs(p.z - b.z) - h, 0);
      if (dx * dx + dz * dz <= R2 * R2) bDamage(b, ZT[3].bdmg);
    }
    for (const s of SOL) if (s.alive && Math.hypot(s.x - p.x, s.z - p.z) < R2) uDamage(s, ZT[3].dmg);
  },
  roar() {
    Snd.roar();
    camShake(0.4);
    const i = zIndexOf(G.bossId);
    if (i >= 0)
      zEach(Z.x[i], Z.z[i], 30, (j) => {
        if (Z.state[j] === 0) Z.wakeT[j] = 0.2 + SR.zombies();
      });
  },
  breath(p, fwd) {
    if (R() < 0.6)
      emit(
        FX.breath,
        p.x,
        p.y,
        p.z,
        fwd.x * 3 + (R() - 0.5),
        fwd.y * 3 + R() * 0.5,
        fwd.z * 3 + (R() - 0.5),
        1 + R() * 0.6,
        0.35 + R() * 0.3,
      );
  },
});
const BOSS_SCALE = 1.35;
boss.root.scale.setScalar(BOSS_SCALE);
export function bossStep(i, dt) {
  const T = ZT[3];
  const x = Z.x[i],
    z = Z.z[i];
  const busy = boss.st.cur.name === 'attack' || boss.st.cur.name === 'roar';
  if (busy) {
    const n = boss.st.cur.name;
    if (boss.done(n)) boss.play('walk');
    else {
      boss.update(dt, 0);
      return;
    }
  }
  bossS.atkCd -= dt;
  bossS.roarT += dt;
  // find something to smash: soldier or building within reach
  let tx = 0,
    tz = 0,
    target = false;
  for (const s of SOL)
    if (s.alive && Math.hypot(s.x - x, s.z - z) < 4.2) {
      tx = s.x;
      tz = s.z;
      target = true;
      break;
    }
  if (!target) {
    const ix = Math.floor(x + HALF),
      iz = Math.floor(z + HALF);
    for (let dz = -3; dz <= 3 && !target; dz++)
      for (let dx = -3; dx <= 3; dx++) {
        if (!inMap(ix + dx, iz + dz)) continue;
        const c = (iz + dz) * N + ix + dx;
        if (gBlock[c] === 2 && distToCell(x, z, c) < 3.0) {
          tx = cx2w(c % N);
          tz = cx2w((c / N) | 0);
          target = true;
          break;
        }
      }
  }
  if (target && bossS.atkCd <= 0) {
    Z.yaw[i] = Math.atan2(tx - x, tz - z);
    bossS.atkCd = 0.6;
    boss.play('attack');
    boss.root.rotation.y = Z.yaw[i];
    boss.update(dt, 0);
    return;
  }
  if (bossS.roarT > 22) {
    bossS.roarT = 0;
    boss.play('roar');
    boss.update(dt, 0);
    return;
  }
  // follow the flow field
  let dx = 0,
    dz = 0;
  const c = cellIdx(x, z);
  if (c >= 0 && fNext[c] >= 0) {
    let nx = fNext[c];
    for (let k = 0; k < 2 && fNext[nx] >= 0 && gBlock[fNext[nx]] === 0; k++) nx = fNext[nx];
    dx = cx2w(nx % N) - x;
    dz = cx2w((nx / N) | 0) - z;
  } else {
    dx = -x;
    dz = -z;
  }
  const d = Math.hypot(dx, dz) + 1e-6;
  dx /= d;
  dz /= d;
  Z.yaw[i] += angDiff(Z.yaw[i], Math.atan2(dx, dz)) * Math.min(1, dt * 1.5);
  const fx = Math.sin(Z.yaw[i]),
    fz = Math.cos(Z.yaw[i]),
    sp = T.spd * smooth(0.2, 1, Math.cos(angDiff(Z.yaw[i], Math.atan2(dx, dz))));
  let nx = x + fx * sp * dt,
    nz = z + fz * sp * dt;
  const r = 1.3;
  if (blockedAt(nx + Math.sign(fx) * r, z)) nx = x;
  if (blockedAt(nx, nz + Math.sign(fz) * r)) nz = z;
  // shove small zombies aside
  zEach(nx, nz, 2.2, (j, d2) => {
    if (j === i || Z.state[j] === 2) return;
    const dd = Math.sqrt(d2) + 1e-3,
      p = ((2.2 - dd) / dd) * 0.5;
    Z.x[j] += (Z.x[j] - nx) * p;
    Z.z[j] += (Z.z[j] - nz) * p;
  });
  const moved = Math.hypot(nx - x, nz - z);
  Z.x[i] = nx;
  Z.z[i] = nz;
  boss.play('walk');
  boss.root.rotation.y = Z.yaw[i];
  boss.root.position.set(nx, 0, nz);
  boss.update(dt, moved / BOSS_SCALE);
}
export function bossRender(dt) {
  if (!boss.root.visible) return;
  const i = zIndexOf(G.bossId);
  if (i >= 0 && Z.state[i] !== 2) {
    boss.root.position.set(Z.x[i], 0, Z.z[i]);
    boss.root.rotation.y = Z.yaw[i];
    boss.hurt = Math.max(0, boss.hurt - dt * 2);
    if (G.time - Z.hitT[i] < 0.05) boss.hurt = 0.4;
    document.getElementById('v-boss').style.width = ((100 * Z.hp[i]) / Z.mhp[i]).toFixed(1) + '%';
  } else if (G.bossDead) {
    bossS.deadT += dt;
    const t = bossS.deadT;
    boss.root.rotation.x = -Math.min(1.35, t * t * 0.9);
    boss.root.position.y = -Math.max(0, t - 2) * 0.8;
    if (t < 2 && R() < 0.5)
      fxDust(boss.root.position.x + (R() - 0.5) * 3, boss.root.position.z + (R() - 0.5) * 3, 2, 2, 1.2);
    if (t > 1.45 && !bossS.fell) {
      bossS.fell = true;
      fxShock(boss.root.position.x, boss.root.position.z - 2.5, 12, false);
      fxDust(boss.root.position.x, boss.root.position.z - 2.5, 60, 5, 1.6, 2.5);
      camShake(0.8);
      Snd.slam();
    }
    if (t > 7) boss.root.visible = false;
  }
}
export function onBossDeath(i) {
  G.bossDead = true;
  bossS.deadT = 0;
  bossS.fell = false;
  document.getElementById('bossbar').hidden = true;
  boss.play('idle');
  Snd.roar();
  msg('尸王倒下了！清剿剩余的尸潮！', 'good');
}

// ---------------------------------------------------------------- main game update
export function gameUpdate(dt) {
  if (G.dirtyEco) ecoRecalc();
  G.ecoT -= dt;
  if (G.ecoT <= 0) {
    G.ecoT += 5;
    G.gold += G.incG;
    G.wood += G.incW;
  }
  // waves
  if (G.wave < WAVES) {
    const left = G.nextWave - G.time;
    if (left <= 30 && !G.warned) {
      G.warned = true;
      msg(G.wave + 1 >= WAVES ? '最终尸潮将在 30 秒后到来……' : `第 ${G.wave + 1} 波尸潮将在 30 秒后到来`, 'warn');
    }
    if (left <= 0) {
      G.wave++;
      G.warned = false;
      startWave(G.wave);
      G.nextWave = G.time + WAVE_GAP;
    }
  }
  spawnFromQueue();
  // win: final wave fully spawned, boss dead, no wave zombies left
  if (!G.over && G.finalSpawned && G.bossDead && !G.spawnQ.length) {
    let left = 0;
    for (let i = 0; i < Z.n; i++) if (Z.wave[i] > 0 && Z.state[i] < 2) left++;
    G.waveLeft = left;
    if (left === 0) gameOver(true);
  }
}
export function callWaveNow() {
  if (G.wave < WAVES && !G.over) {
    G.nextWave = G.time;
    G.warned = true;
  }
}
export function gameOver(win) {
  if (G.over) return;
  G.over = true;
  G.won = win;
  if (!TEST) setTimeout(() => showEnd(win), win ? 1500 : 2500);
  if (!win) {
    const cc = BLD.find((b) => b.def.key === 'cc');
    if (cc) {
      fxShock(cc.x, cc.z, 14, true);
      fxFlash(cc.x, 3, cc.z, 80);
      camShake(1);
    }
  }
}

export function newGame(diff, seed = 1) {
  seedSim(seed);
  for (const b of BLD) if (b.alive) bDestroy(b, true);
  BLD.length = 0;
  gBld.fill(-1);
  gClaim.fill(-1);
  for (let c = 0; c < NN; c++) if (gBlock[c] === 2) gBlock[c] = 0;
  zClear();
  uClear();
  projs.length = 0;
  Object.assign(G, {
    over: false,
    won: false,
    time: 0,
    step: 0,
    seed,
    diff,
    gold: 250,
    wood: 150,
    ecoT: 5,
    dirtyEco: true,
    wave: 0,
    nextWave: FIRST_WAVE,
    kills: 0,
    deaths: 0,
    infected: 0,
    warned: false,
    lastInfMsg: -99,
    spawnQ: [],
    bossId: -1,
    bossDead: false,
    finalSpawned: false,
    bossSpawnT: 0,
    waveLeft: 0,
  });
  boss.root.visible = false;
  boss.root.rotation.set(0, 0, 0);
  boss.root.position.set(0, 0, 0);
  boss.play('idle');
  document.getElementById('bossbar').hidden = true;
  placeBuilding('cc', 0, 0, true);
  territoryUpdate();
  wallsRebuild();
  for (let k = 0; k < 4; k++) uSpawn('ranger', -1.5 + k, 4.2);
  computeFlow();
  FLOW.last = 0;
  spawnDormant(rng(WORLD_SEED + Math.floor(diff * 10)));
  ecoRecalc();
}
