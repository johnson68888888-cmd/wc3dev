// Game sim: state, economy, dormant clusters, waves, boss spawn, win / lose, new game.
import { rng, TAU } from '@wc3dev/core';
import { blockedAt, cx2w, gBld, gBlock, gClaim, LAYOUT, N, NN, WORLD_SEED } from './grid.ts';
import { computeFlow, fDist, FLOW } from './flow.ts';
import { bossDied, bossReset, bossSpawned } from './boss.js';
import { projs } from './projectiles.ts';
import { seedSim, SR } from './sim-rng.ts';
import { E, EV } from './events.ts';
import { CMD } from './commands.ts';
import { Z, zClear, zSpawn } from './zombies.ts';
import { bDestroy, BLD, placeBuilding, territoryUpdate } from './buildings.js';
import { uClear, uSpawn } from './units.js';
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
  spawnQ: /** @type {{ side: number; type: number; t: number }[]} */ ([]),
  sideCells: /** @type {number[][]} */ ([]), // wave spawn cells per map side, fixed when a wave starts
  bossId: -1,
  bossDead: false,
  finalSpawned: false,
  bossSpawnT: 0,
  bossSide: 0,
  waveLeft: 0,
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
function computeSideCells() {
  const sideCells = SIDES.map(([sx, sz]) =>
    freeCellsWhere((x, z) => {
      const along = x * sx + z * sz,
        across = Math.abs(x * sz - z * sx);
      return along > 76 && along < 93 && across < 70;
    }),
  );
  for (let k = 0; k < 4; k++)
    if (!sideCells[k].length) sideCells[k] = freeCellsWhere((x, z) => Math.max(Math.abs(x), Math.abs(z)) > 70);
  G.sideCells = sideCells;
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
  EV.emit(
    E.waveStart,
    total,
    0,
    0,
    k,
    sides.reduce((m, s) => m | (1 << s), 0),
  );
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
      cells = G.sideCells[q.side];
    if (!cells.length) continue;
    const c = cells[Math.floor(SR.waves() * cells.length)];
    zSpawn(q.type, cx2w(c % N) + (SR.waves() - 0.5) * 0.8, cx2w((c / N) | 0) + (SR.waves() - 0.5) * 0.8, true, G.wave);
  }
  if (G.bossSpawnT && G.time >= G.bossSpawnT && G.bossId < 0) {
    G.bossSpawnT = 0;
    const cells = G.sideCells[G.bossSide],
      c = cells[Math.floor(SR.waves() * cells.length)];
    const i = zSpawn(3, cx2w(c % N), cx2w((c / N) | 0), true, WAVES);
    G.bossId = Z.id[i];
    bossSpawned();
    EV.emit(E.bossSpawn, Z.x[i], 0, Z.z[i]);
  }
}

export function onBossDeath(i) {
  G.bossDead = true;
  bossDied();
  EV.emit(E.bossDie, Z.x[i], 0, Z.z[i]);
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
      EV.emit(E.waveWarn, 0, 0, 0, G.wave + 1);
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
  EV.emit(E.gameOver, 0, 0, 0, win ? 1 : 0);
}

export function newGame(diff, seed = 1) {
  seedSim(seed);
  EV.clear();
  CMD.clear();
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
    sideCells: [],
    bossId: -1,
    bossDead: false,
    finalSpawned: false,
    bossSpawnT: 0,
    bossSide: 0,
    waveLeft: 0,
  });
  bossReset();
  placeBuilding('cc', 0, 0, true);
  territoryUpdate();
  LAYOUT.wallVer++;
  for (let k = 0; k < 4; k++) uSpawn('ranger', -1.5 + k, 4.2);
  computeFlow();
  FLOW.last = 0;
  FLOW.soft = false;
  FLOW.softT = 0;
  spawnDormant(rng(WORLD_SEED + Math.floor(diff * 10)));
  ecoRecalc();
}
