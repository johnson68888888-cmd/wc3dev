// Game state: resources, economy ticks, wave clock, win / lose, new game.
import { bossDied, bossReset } from './boss.js';
import { bDestroy, BLD, placeBuilding, territoryUpdate } from './buildings.ts';
import { CMD } from './commands.ts';
import { ECO_TICK, FIRST_WAVE, START, WAVES } from './data/game.ts';
import { E, EV } from './events.ts';
import { computeFlow, FLOW } from './flow.ts';
import { gBld, gBlock, gClaim, LAYOUT, NN } from './grid.ts';
import { projs } from './projectiles.ts';
import { seedSim } from './sim-rng.ts';
import { uClear, uSpawn } from './units.ts';
import { spawnDormant, spawnFromQueue, waveClock } from './waves.ts';
import { type ZType, Z, zClear } from './zombies.ts';

/** A queued wave zombie: map side 0..3, zombie type, spawn time. */
export interface Spawn {
  side: number;
  type: ZType;
  t: number;
}

/** Everything a new game resets. */
function freshState(diff: number, seed: number) {
  return {
    over: false,
    won: false,
    time: 0,
    step: 0,
    seed,
    diff,
    gold: START.gold as number,
    wood: START.wood as number,
    popCap: 0,
    incG: 0,
    incW: 0,
    ecoT: ECO_TICK as number,
    dirtyEco: true,
    wave: 0,
    nextWave: FIRST_WAVE as number,
    kills: 0,
    deaths: 0,
    infected: 0,
    warned: false,
    lastInfMsg: -99,
    spawnQ: [] as Spawn[],
    /** wave spawn cells per map side, fixed when a wave starts */
    sideCells: [] as number[][],
    bossId: -1,
    bossDead: false,
    finalSpawned: false,
    bossSpawnT: 0,
    bossSide: 0,
    /** wave zombies still alive once the final wave and boss are out */
    waveLeft: 0,
  };
}

/** started and speed belong to the session; the rest is the game (saved, hashed, reset by newGame). */
export const G = { started: false, speed: 1, ...freshState(1, 1) };

export function ecoRecalc(): void {
  let g = 0;
  let w = 0;
  let pop = 0;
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

export function gameUpdate(dt: number): void {
  if (G.dirtyEco) ecoRecalc();
  G.ecoT -= dt;
  if (G.ecoT <= 0) {
    G.ecoT += ECO_TICK;
    G.gold += G.incG;
    G.wood += G.incW;
  }
  waveClock();
  spawnFromQueue();
  winCheck();
}

/** Won when the final wave is fully out, the boss is dead and no wave zombie is left. */
function winCheck(): void {
  if (G.over || !G.finalSpawned || !G.bossDead || G.spawnQ.length) return;
  let left = 0;
  for (let i = 0; i < Z.n; i++) if (Z.wave[i] > 0 && Z.state[i] < 2) left++;
  G.waveLeft = left;
  if (left === 0) gameOver(true);
}

export function onBossDeath(i: number): void {
  G.bossDead = true;
  bossDied();
  EV.emit(E.bossDie, Z.x[i], 0, Z.z[i]);
}

/** Starts the next wave now (the warning is skipped). */
export function callWaveNow(): void {
  if (G.wave >= WAVES || G.over) return;
  G.nextWave = G.time;
  G.warned = true;
}

export function gameOver(win: boolean): void {
  if (G.over) return;
  G.over = true;
  G.won = win;
  EV.emit(E.gameOver, 0, 0, 0, win ? 1 : 0);
}

/** Clears the map and starts over: command centre, four rangers, sleeping groups. Same seed, same game. */
export function newGame(diff: number, seed = 1): void {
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
  Object.assign(G, freshState(diff, seed));
  bossReset();
  placeBuilding('cc', 0, 0, true);
  territoryUpdate();
  LAYOUT.wallVer++;
  for (let k = 0; k < 4; k++) uSpawn('ranger', -1.5 + k, 4.2);
  computeFlow();
  FLOW.last = 0;
  FLOW.soft = false;
  FLOW.softT = 0;
  spawnDormant(diff);
  ecoRecalc();
}
