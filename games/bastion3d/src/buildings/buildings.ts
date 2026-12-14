// Building sim: placement, construction, sawmills, territory, damage, destruction. No three / DOM.

import { eachDiscCell } from '@wc3dev/rts/sim';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF, type BuildingDef, type BuildingKey } from '../data/buildings.ts';
import { type AtkType, BUILDING_ARMOR, dmgMul } from '../data/damage.ts';
import { materialMul } from '../data/material.ts';
import { BUILD_NOISE } from '../data/noise-carry.ts';
import { SETS } from '../data/sets.ts';
import type { UnitKey } from '../data/units.ts';
import { GARRISON } from '../data/units.ts';
import type { LevelDef } from '../data/upgrades.ts';
import { setLive } from '../gear/sets.ts';
import { runBuilt, runLost } from '../meta/run-stats.ts';
import { bldHpMul } from '../meta/tech-bonuses.ts';
import { E, EV } from '../sim/events.ts';
import { DEV, G, gameOver } from '../sim/game-state.ts';
import type { BuildingId, SoldierId } from '../sim/ids.ts';
import { CELL, FLOW, gBld, gBlock, gClaim, gCut, HALF, inMap, LAYOUT, N, wallTouched } from '../world/grid.ts';
import { noiseAt } from '../zombies/noise.ts';
import { leaveRubble } from './rubble.ts';
import { territoryUpdate } from './territory.ts';

/** Stats of a building at its current level: the def merged with its upgrade row. */
export type Stats = BuildingDef &
  Partial<Pick<LevelDef, 'model' | 'sawReach' | 'sawTrees' | 'treesPerWood' | 'sawWood' | 'ig' | 'iw' | 'pop'>>;

export interface Building {
  id: BuildingId;
  def: BuildingDef;
  x: number;
  z: number;
  cells: number[];
  hp: number;
  mhp: number;
  lv: number;
  st: Stats;
  rep: number;
  alive: boolean;
  done: boolean;
  prog: number;
  cd: number;
  hitT: number;
  trees: number[];
  woodRate: number;
  dry: boolean;
  queue: UnitKey[];
  qt: number;
  rally: [number, number] | null;
  rallyUnit: SoldierId | null;
  aimYaw: number;
  shotT: number;
  hpAtDone: number;
  rubble: number;
  heat: number;
  garN: number;
  garU: number[];
  garHp: number[];
  garKills: number[];
  garCd: number[];
}

export interface Footprint {
  ix0: number;
  iz0: number;
  /** cell indices, -1 outside the map */
  cells: number[];
  cx: number;
  cz: number;
}

export const BLD: Building[] = []; // index = building id; destroyed buildings stay with alive = false

/** A finished building matching `match` whose footprint edge is within `reach` m of (x, z) (Chebyshev distance). */
export function nearBuilding(
  x: number,
  z: number,
  reach: number,
  match: (b: Building) => boolean,
): Building | undefined {
  return BLD.find(
    (b) => b.alive && b.done && match(b) && Math.max(Math.abs(x - b.x), Math.abs(z - b.z)) <= b.def.w / 2 + reach,
  );
}

// ---------------------------------------------------------------- placement
/** Footprint of `def` centred near (x, z), written into `out` (reused by the per-frame placement preview). */
export function footprint(def: BuildingDef, x: number, z: number, out: Footprint = emptyFootprint()): Footprint {
  const w = def.w;
  const ix0 = Math.round(x + HALF - w / 2);
  const iz0 = Math.round(z + HALF - w / 2);
  out.cells.length = 0;
  for (let dz = 0; dz < w; dz++)
    for (let dx = 0; dx < w; dx++) out.cells.push(inMap(ix0 + dx, iz0 + dz) ? (iz0 + dz) * N + ix0 + dx : -1);
  out.ix0 = ix0;
  out.iz0 = iz0;
  out.cx = ix0 - HALF + w / 2;
  out.cz = iz0 - HALF + w / 2;
  return out;
}
const emptyFootprint = (): Footprint => ({ ix0: 0, iz0: 0, cells: [], cx: 0, cz: 0 });

export function canAfford(def: BuildingDef, n = 1): boolean {
  return G.gold >= def.gold * n && G.wood >= def.wood * n;
}

/** Places a building (no checks); `instant` skips construction. */
export function placeBuilding(key: BuildingKey, x: number, z: number, instant = false): Building {
  const def: BuildingDef = BDEF[key];
  const fp = footprint(def, x, z);
  const mhp = Math.round(def.hp * bldHpMul(!!(def.wall || def.range)));
  const b: Building = {
    id: BLD.length as BuildingId,
    def,
    x: fp.cx,
    z: fp.cz,
    cells: fp.cells,
    hp: instant ? mhp : Math.max(1, mhp * BLD_RULES.siteHp),
    mhp,
    lv: 1,
    st: def,
    rep: 0,
    alive: true,
    done: instant,
    prog: instant ? 1 : 0,
    cd: 0,
    hitT: -99,
    trees: [],
    woodRate: 0,
    dry: false,
    queue: [],
    qt: 0,
    rally: null,
    rallyUnit: null,
    aimYaw: 0,
    shotT: -99,
    hpAtDone: 1,
    rubble: 0,
    heat: 0,
    garN: 0,
    garU: garCol(def),
    garHp: garCol(def),
    garKills: garCol(def),
    garCd: garCol(def),
  };
  BLD.push(b);
  for (const c of fp.cells) {
    gBlock[c] = CELL.building;
    gBld[c] = b.id;
  }
  LAYOUT.ver++;
  if (def.wall) wallTouched(b.id);
  if (!instant) {
    EV.emit(E.placed, b.x, 0, b.z, 0, b.id);
    runBuilt();
  } else onBuildingDone(b);
  FLOW.dirty = true;
  return b;
}

const garCol = (def: BuildingDef): number[] => Array.from({ length: def.garrison ?? 0 }, () => 0);

function onBuildingDone(b: Building): void {
  b.done = true;
  b.prog = 1;
  b.hp = Math.max(b.hp, b.mhp * b.hpAtDone);
  if (b.def.wall) wallTouched(b.id);
  if (b.def.key === 'saw') sawClaim(b);
  if (b.def.terr) territoryUpdate(BLD);
  G.dirtyEco = true;
}

/** Construction progress; hp grows with it (scaled by G.rules.buildSpeed). */
export function constructStep(b: Building, dt: number): void {
  const eff = dt * G.rules.buildSpeed;
  const before = Math.floor(b.prog * BUILD_NOISE.steps);
  b.prog = Math.min(1, b.prog + eff / b.def.bt);
  if (G.night && Math.floor(b.prog * BUILD_NOISE.steps) !== before) noiseAt(b.x, b.z, BUILD_NOISE.loud);
  b.hp = Math.min(b.mhp, b.hp + (b.mhp * (1 - BLD_RULES.siteHp) * eff) / b.def.bt);
  if (b.def.wall) wallTouched(b.id);
  if (b.prog < 1) return;
  b.hpAtDone = b.hp / b.mhp;
  onBuildingDone(b);
}

/** Sawmill reach, tree cap, trees per wood and wood/tick cap at `b`'s current upgrade level. */
export function sawStats(b?: Pick<Building, 'st'>): { reach: number; trees: number; perWood: number; maxWood: number } {
  const R = BLD_RULES;
  const s = b?.st;
  return {
    reach: s?.sawReach ?? R.sawReach,
    trees: s?.sawTrees ?? R.sawTrees,
    perWood: s?.treesPerWood ?? R.treesPerWood,
    maxWood: s?.sawWood ?? R.sawWood,
  };
}
function eachSawCell(x: number, z: number, fn: (c: number) => void, reach: number = BLD_RULES.sawReach): void {
  eachDiscCell(N, Math.floor(x + HALF), Math.floor(z + HALF), reach, fn);
}
/** Trees in sawmill range not claimed by another sawmill. */
export function sawPreview(x: number, z: number, ignore = -1): number {
  let n = 0;
  eachSawCell(x, z, (c) => {
    if (gBlock[c] === CELL.tree && (gClaim[c] < 0 || gClaim[c] === ignore)) n++;
  });
  return n;
}
/** Wood left in the trees a sawmill at (x, z) would claim (-1 when trees hold infinite wood). */
export function sawPreviewWood(x: number, z: number): number {
  const cap = G.rules.woodPerTree;
  if (cap <= 0) return -1;
  let n = 0;
  let wood = 0;
  eachSawCell(x, z, (c) => {
    if (gBlock[c] !== CELL.tree || gClaim[c] >= 0 || n >= BLD_RULES.sawTrees) return;
    n++;
    wood += cap - gCut[c];
  });
  return wood;
}
/** Adds unclaimed trees in reach to sawmill b, up to its level cap. */
export function sawClaim(b: Building): void {
  const st = sawStats(b);
  eachSawCell(
    b.x,
    b.z,
    (c) => {
      if (gBlock[c] !== CELL.tree || gClaim[c] >= 0 || b.trees.length >= st.trees) return;
      gClaim[c] = b.id;
      b.trees.push(c);
    },
    st.reach,
  );
  b.woodRate = sawWoodRate(b.trees.length, b);
}
/** Wood per economy tick of a sawmill with `trees` trees in reach (respects upgrade level). */
export function sawWoodRate(trees: number, b?: Pick<Building, 'st'>): number {
  const st = sawStats(b);
  return Math.min(st.maxWood, Math.floor(Math.min(st.trees, trees) / st.perWood));
}

// ---------------------------------------------------------------- damage / destruction
/** Damages building b by an atk hit of dmg, scaled by the building armor type and material. */
export function bDamage(b: Building, dmg: number, atk: AtkType): void {
  if (!b.alive || DEV.god) return;
  const typed = dmg * dmgMul(atk, BUILDING_ARMOR) * materialMul(b.def.key, atk) * (1 - GARRISON.armor * b.garN);
  b.hp -= setLive('wall') >= 2 ? typed * SETS.wall.bldTake : typed;
  b.hitT = G.time;
  if (b.def.wall) wallTouched(b.id);
  EV.emit(E.bldHit, b.x, 0, b.z, dmg, b.id);
  if (b.def.wall && b.mhp - b.hp > 0) FLOW.soft = true; // wall cost depends on hp
  if (b.hp <= 0) bDestroy(b);
}

/** Frees b's cells and its claimed trees; neighbouring sawmills take over the trees in their reach. */
function vacate(b: Building): void {
  for (const c of b.cells) {
    gBlock[c] = CELL.free;
    gBld[c] = -1;
  }
  LAYOUT.ver++;
  if (b.def.wall) wallTouched(b.id);
  if (!b.trees.length) return;
  for (const c of b.trees) if (gClaim[c] === b.id) gClaim[c] = -1;
  b.trees = [];
  for (const o of BLD) if (o.alive && o.done && o.def.key === 'saw') sawClaim(o);
}

/** Set by sim.ts: collapse.ts's `collapseAt` / `releaseHouse` (collapse.ts needs units.ts, which imports this
 *  module) and the build deputy's `deputyFell` (a building fell to damage). */
export const BLD_HOOK: {
  collapse: (b: Building) => void;
  release: (b: Building, n: number, spread: number) => void;
  fell: (b: Building) => void;
} = { collapse: () => {}, release: () => {}, fell: () => {} };

/** Removes b from the map; `quiet` (new game, demolish) skips events and consequences (house zombies, defeat). */
export function bDestroy(b: Building, quiet = false): void {
  if (!b.alive) return;
  b.alive = false;
  b.hp = 0;
  vacate(b);
  if (!quiet) {
    leaveRubble(b);
    BLD_HOOK.collapse(b);
  }
  FLOW.dirty = true;
  if (b.done && b.def.terr) territoryUpdate(BLD);
  G.dirtyEco = true;
  if (quiet) return;
  EV.emit(E.bldDestroyed, b.x, 0, b.z, 0, b.id);
  BLD_HOOK.fell(b);
  runLost(!!b.def.wall);
  if (b.def.key === 'house') {
    const n = BLD_RULES.houseZombies;
    BLD_HOOK.release(b, n, BLD_RULES.houseSpread);
    G.infected += n;
  } else if (b.def.key === 'cc') gameOver(false);
}
