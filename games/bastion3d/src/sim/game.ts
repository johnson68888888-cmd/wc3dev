// Game flow: economy ticks, win check, new game (the state itself is game-state.ts).

import { nestGrowth, refreshMutations } from '../ai/horde-economy.ts';
import { industryIncome, payIndustry } from '../ai/horde-income.ts';
import { arcaneReset } from '../arcane/state.ts';
import { lairFell } from '../boss/boss-lair.ts';
import { bossReset } from '../boss/boss-state.ts';
import { inHell } from '../boss/hell.ts';
import { revivalStep } from '../boss/revival.ts';
import { crushReset } from '../boss/tree-crush.ts';
import { BLD, BLD_HOOK, type Building } from '../buildings/buildings.ts';
import { sawClaim } from '../buildings/sawmill.ts';
import { calamityReset } from '../calamity/state.ts';
import { FACTION_COUNT, RES_KEYS } from '../data/factions.ts';
import { ECO_TICK } from '../data/game.ts';
import { DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import { DEFAULT_RULES, type GameRules } from '../data/rules.ts';
import { IN, runGain, runReset } from '../meta/run-stats.ts';
import { restoreRim } from '../scenario/rim.ts';
import { siteIncome } from '../scenario/sites.ts';
import { mapReset } from '../scenario/triggers.ts';
import { deposit } from '../sim/storage.ts';
import { skyReset } from '../sky/state.ts';
import { courtReset } from '../tide/state.ts';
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
  gGate,
  gRotBlock,
  isMap,
  LAYOUT,
  MAP,
  N,
  NN,
  TREE_FELLS,
  terrData,
  trees,
} from '../world/grid.ts';
import { restoreMap } from '../world/map-copy.ts';
import { genMap } from '../world/map-gen.ts';
import { visionReset, visionUpdate } from '../world/vision.ts';
import { noiseClear } from '../zombies/noise.ts';
import { hellBreach, spawnFromQueue, waveClock } from '../zombies/waves.ts';
import { zClear, zGridInit } from '../zombies/zombies.ts';
import { CMD } from './commands.ts';
import { E, EV } from './events.ts';
import { HUMAN, isAlly } from './faction.ts';
import { DEV, freshState, G } from './game-state.ts';
import { buildingLost, outcomeStep } from './outcome.ts';
import { seedSim } from './sim-rng.ts';

BLD_HOOK.lost = (b) => {
  if (b.def.lair && inHell() && !G.rules.endless) hellBreach(b.id);
  else lairFell(b);
  buildingLost(b);
};

/** Each faction's income per tick and population room from its finished buildings (and the human's from map sites);
 *  G.rules.incomeMul scales the income. */
export function ecoRecalc(): void {
  for (let f = 0; f < FACTION_COUNT; f++) {
    for (const k of RES_KEYS) G.income[f][k] = 0;
    G.popCap[f] = 0;
  }
  for (const b of BLD) if (b.alive && b.done) addEco(b);
  const site = siteIncome();
  G.income[HUMAN].gold += site.gold;
  G.income[HUMAN].wood += site.wood;
  scaleIncome(G.rules.incomeMul);
  industryIncome();
  G.dirtyEco = false;
}

/** G.rules.incomeMul scales the income of the player's side only. */
function scaleIncome(mul: number): void {
  if (mul === 1) return;
  for (let f = 0; f < FACTION_COUNT; f++)
    if (isAlly(HUMAN, f)) for (const k of RES_KEYS) G.income[f][k] = Math.round(G.income[f][k] * mul);
}

/** Finished building b's income and population room, added to its faction's. */
function addEco(b: Building): void {
  const inc = G.income[b.f];
  inc.gold += b.st.ig ?? b.def.ig ?? 0;
  inc.wood += b.st.iw ?? b.def.iw ?? 0;
  inc.essence += (b.def.ie ?? 0) * (b.def.key === 'nest' ? nestGrowth() : 1);
  G.popCap[b.f] += b.st.pop ?? b.def.pop ?? 0;
  if (b.def.key === 'hive') inc.bone++;
  if (b.def.key === 'saw') inc.wood += b.woodRate;
}

/** Economy tick: every faction's income goes into its wallet. */
function payIncome(): void {
  for (let f = 0; f < FACTION_COUNT; f++) {
    if (payIndustry(f)) continue;
    if (f !== HUMAN) {
      for (const k of RES_KEYS) G.wallet[f][k] += G.income[f][k];
      continue;
    }
    const income = G.income[f];
    const gold = deposit(f, 'gold', income.gold);
    const wood = deposit(f, 'wood', income.wood);
    runGain(IN.eco, gold, wood);
    if (gold > 0 || wood > 0) EV.emit(E.income, 0, 0, 0, Number(gold > 0), Number(wood > 0));
    sawDeplete(wood >= income.wood ? Number.POSITIVE_INFINITY : Math.ceil(wood / G.rules.incomeMul));
  }
}

// Sawmill depletion: the wood a sawmill produced comes out of its claimed trees; an empty tree is felled and the mill
// claims the next free one in reach. When G.rules.woodPerTree <= 0, trees never run dry.
/** Takes `need` wood from the trees of sawmill b in claim order; returns true when a tree ran empty and was felled. */
function cutTrees(b: Building, need: number): boolean {
  const cap = G.rules.woodPerTree;
  if (cap <= 0) return false;
  LAYOUT.cutVer++;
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
export function sawDeplete(quota = Number.POSITIVE_INFINITY): void {
  let remaining = quota;
  for (let k = 0; k < BLD.length; k++) {
    const b = BLD[k];
    if (!b.alive || !b.done || b.def.key !== 'saw' || b.woodRate <= 0) continue;

    const amount = b.f === HUMAN ? Math.min(remaining, b.woodRate) : b.woodRate;
    if (b.f === HUMAN) remaining -= amount;
    if (!amount || !cutTrees(b, amount)) continue;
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
    payIncome();
  }
  waveClock();
  if (G.rules.endless) revivalStep();
  nightStep();
  spawnFromQueue();
  outcomeStep();
}

/**
 * Puts map `m` on the grid (a no-op when it is there already, only the forest put back when trees fell) and sizes the
 * systems that index it.
 */
export function useMap(m: MapSpec): void {
  const same = N > 0 && isMap(m);
  if (same && !TREE_FELLS.felled) return;
  if (same) restoreMap();
  else genMap(m);
  zGridInit();
  flowInit();
}

/**
 * Clears the map and starts over: command centre, four rangers, sleeping groups (or open-map base pick on 'pick').
 */
export function newGame(diff: number, seed = 1, map: MapSpec = DEFAULT_MAP, rules: GameRules = DEFAULT_RULES): void {
  const previous = previousClearing(map);
  useMap(map);
  seedSim(seed);
  EV.clear();
  CMD.clear();
  BLD.length = 0; // the grids are cleared below: no per-building teardown needed
  gBld.fill(-1);
  gGate.fill(0);
  gClaim.fill(-1);
  gFire.fill(0);
  gCut.fill(0);
  terrData.fill(0);
  gRotBlock.fill(0);
  for (let c = 0; c < NN; c++) if (gBlock[c] === CELL.building) gBlock[c] = CELL.free;
  zClear();
  uClear();
  P.clear();
  noiseClear();
  courtReset();
  skyReset();
  arcaneReset();
  calamityReset();
  Object.assign(G, freshState(diff, seed, map, rules));
  refreshMutations();
  restoreRim();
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
  if (previous && previous.cells.length === trees.length && trees.every((t, i) => previous.cells[i] === t.c))
    LAYOUT.reused = previous.version;
}

// On a restart rebuild the simulation grid, but retain the prepared view only for the identical forest and map.
function previousClearing(map: MapSpec) {
  if (!N || !isMap(map) || !TREE_FELLS.felled || TREE_FELLS.queue.length || TREE_FELLS.fresh.length) return;
  return { version: LAYOUT.mapVer, cells: trees.map((t) => t.c) };
}
