// Game flow: economy ticks, win check, new game (the state itself is game-state.ts).
import { bossReset } from './boss-state.ts';
import { BLD, placeBuilding, territoryUpdate } from './buildings.ts';
import { placeCamps } from './camps.ts';
import { CMD } from './commands.ts';
import { ECO_TICK, START_RANGER_Z, START_RANGERS } from './data/game.ts';
import { DEFAULT_MAP, type MapSpec } from './data/map.ts';
import { detectUpdate } from './detect.ts';
import { EV } from './events.ts';
import { computeFlow, flowInit } from './flow.ts';
import { DEV, freshState, G, gameOver } from './game-state.ts';
import { CELL, FLOW, gBld, gBlock, gClaim, isMap, LAYOUT, N, NN } from './grid.ts';
import { genMap } from './map-gen.ts';
import { nightStep } from './night.ts';
import { P } from './projectiles.ts';
import { IN, runGain, runReset } from './run-stats.ts';
import { seedSim } from './sim-rng.ts';
import { uClear, uSpawn } from './units.ts';
import { visionReset, visionUpdate } from './vision.ts';
import { spawnDormant, spawnFromQueue, waveClock } from './waves.ts';
import { Z, ZSTATE, zClear, zGridInit } from './zombies.ts';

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
    runGain(IN.eco, G.incG, G.incW);
  }
  waveClock();
  nightStep();
  spawnFromQueue();
  winCheck();
}

/** Won when the final wave is fully out, the boss is dead and no wave zombie is left. */
function winCheck(): void {
  if (G.over || !G.finalSpawned || !G.bossDead || G.spawnQ.length) return;
  let left = 0;
  for (let i = 0; i < Z.n; i++) if (Z.wave[i] > 0 && Z.state[i] !== ZSTATE.dying) left++;
  G.waveLeft = left;
  if (left === 0) gameOver(true);
}

/** Puts map `m` on the grid (a no-op when it is there already) and sizes the systems that index it. */
export function useMap(m: MapSpec): void {
  if (N > 0 && isMap(m)) return;
  genMap(m);
  flowInit();
  zGridInit();
}

/** Clears the map and starts over: command centre, four rangers, sleeping groups. Same seed + map, same game. */
export function newGame(diff: number, seed = 1, map: MapSpec = DEFAULT_MAP): void {
  useMap(map);
  seedSim(seed);
  EV.clear();
  CMD.clear();
  BLD.length = 0; // the grids are cleared below: no per-building teardown needed
  gBld.fill(-1);
  gClaim.fill(-1);
  for (let c = 0; c < NN; c++) if (gBlock[c] === CELL.building) gBlock[c] = CELL.free;
  zClear();
  uClear();
  P.clear();
  Object.assign(G, freshState(diff, seed, map));
  DEV.god = false;
  runReset();
  bossReset();
  placeBuilding('cc', 0, 0, true);
  territoryUpdate();
  LAYOUT.wallVer++;
  for (let k = 0; k < START_RANGERS; k++) uSpawn('ranger', k - (START_RANGERS - 1) / 2, START_RANGER_Z);
  computeFlow();
  FLOW.last = 0;
  FLOW.soft = false;
  FLOW.softT = 0;
  placeCamps();
  spawnDormant(diff);
  ecoRecalc();
  visionReset();
  visionUpdate();
  detectUpdate();
}
