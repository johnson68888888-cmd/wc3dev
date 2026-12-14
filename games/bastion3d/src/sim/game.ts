// Game flow: economy ticks, win check, new game (the state itself is game-state.ts).
import { bossReset } from '../boss/boss-state.ts';
import { crushReset } from '../boss/tree-crush.ts';
import { BLD, type Building, sawClaim } from '../buildings/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import { DEFAULT_RULES, type GameRules } from '../data/rules.ts';
import { IN, runGain, runReset } from '../meta/run-stats.ts';
import { siteIncome } from '../scenario/sites.ts';
import { mapReset } from '../scenario/triggers.ts';
import { P } from '../units/projectiles.ts';
import { uClear } from '../units/units.ts';
import { nightStep } from '../weather/night.ts';
import { flowInit } from '../world/flow.ts';
import { foundBaseAt } from '../world/found-base.ts';
import {
  CAMP,
  CELL,
  fellTree,
  gBld,
  gBlock,
  gClaim,
  gCut,
  gFire,
  isMap,
  MAP,
  N,
  NN,
  TREE_FELLS,
} from '../world/grid.ts';
import { genMap } from '../world/map-gen.ts';
import { visionReset, visionUpdate } from '../world/vision.ts';
import { noiseClear } from '../zombies/noise.ts';
import { spawnFromQueue, waveClock } from '../zombies/waves.ts';
import { Z, ZSTATE, zClear, zGridInit } from '../zombies/zombies.ts';
import { CMD } from './commands.ts';
import { E, EV } from './events.ts';
import { DEV, freshState, G, gameOver } from './game-state.ts';
import { seedSim } from './sim-rng.ts';

export function ecoRecalc(): void {
  let g = 0;
  let w = 0;
  let pop = 0;
  for (const b of BLD) {
    if (!b.alive || !b.done) continue;
    g += b.st.ig ?? b.def.ig ?? 0;
    w += b.st.iw ?? b.def.iw ?? 0;
    pop += b.st.pop ?? b.def.pop ?? 0;
    if (b.def.key === 'saw') w += b.woodRate;
  }
  const site = siteIncome();
  g += site.gold;
  w += site.wood;
  const mul = G.rules.incomeMul;
  G.incG = mul === 1 ? g : Math.round(g * mul);
  G.incW = mul === 1 ? w : Math.round(w * mul);
  G.popCap = pop;
  G.dirtyEco = false;
}

// Sawmill depletion: the wood a sawmill produced comes out of its claimed trees; an empty tree is felled and the mill
// claims the next free one in reach. When G.rules.woodPerTree <= 0, trees never run dry.
/** Takes `need` wood from the trees of sawmill b in claim order; returns true when a tree ran empty and was felled. */
function cutTrees(b: Building, need: number): boolean {
  const cap = G.rules.woodPerTree;
  if (cap <= 0) return false;
  let felled = false;
  let left = need;
  for (let i = 0; left > 0 && i < b.trees.length; ) {
    const c = b.trees[i];
    const take = Math.min(left, cap - gCut[c]);
    gCut[c] += take;
    left -= take;
    if (gCut[c] < cap) break;
    gCut[c] = 0;
    gClaim[c] = -1;
    b.trees.splice(i, 1);
    fellTree(c);
    felled = true;
  }
  return felled;
}

/** Economy tick, after the income was paid: sawmills use up their trees, fell the empty ones and claim more. */
export function sawDeplete(): void {
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (!b.alive || !b.done || b.def.key !== 'saw' || b.woodRate <= 0) continue;
    if (!cutTrees(b, b.woodRate)) continue;
    sawClaim(b);
    G.dirtyEco = true;
    if (b.woodRate > 0 || b.dry) continue;
    b.dry = true;
    EV.emit(E.sawDry, b.x, 0, b.z, 0, b.id);
  }
}

export function gameUpdate(dt: number): void {
  if (!G.founded) return;
  if (G.dirtyEco) ecoRecalc();
  G.ecoT -= dt;
  if (G.ecoT <= 0) {
    G.ecoT += ECO_TICK;
    G.gold += G.incG;
    G.wood += G.incW;
    sawDeplete();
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
  if (N > 0 && isMap(m) && !TREE_FELLS.felled) return;
  genMap(m);
  flowInit();
  zGridInit();
}

/**
 * Clears the map and starts over: command centre, four rangers, sleeping groups (or open-map base pick on 'pick').
 */
export function newGame(diff: number, seed = 1, map: MapSpec = DEFAULT_MAP, rules: GameRules = DEFAULT_RULES): void {
  useMap(map);
  seedSim(seed);
  EV.clear();
  CMD.clear();
  BLD.length = 0; // the grids are cleared below: no per-building teardown needed
  gBld.fill(-1);
  gClaim.fill(-1);
  gFire.fill(0);
  gCut.fill(0);
  for (let c = 0; c < NN; c++) if (gBlock[c] === CELL.building || gBlock[c] === CELL.rubble) gBlock[c] = CELL.free;
  zClear();
  uClear();
  P.clear();
  noiseClear();
  Object.assign(G, freshState(diff, seed, map, rules));
  mapReset();
  G.campX = CAMP.x;
  G.campZ = CAMP.z;
  DEV.god = false;
  runReset();
  bossReset();
  crushReset();
  if (MAP.spawn === 'pick') {
    G.founded = false;
    G.dirtyEco = false;
    visionReset();
    visionUpdate();
    return;
  }
  foundBaseAt(CAMP.x, CAMP.z, false);
}
