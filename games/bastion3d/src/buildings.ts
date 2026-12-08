// Building sim: placement, construction, sawmills, territory, damage, destruction. No three / DOM.

import { eachDiscCell } from '@wc3dev/rts/sim';
import { BLD_RULES } from './data/building-rules.ts';
import { BDEF, type BuildingDef, type BuildingKey, type LevelDef } from './data/buildings.ts';
import { type AtkType, BUILDING_ARMOR, dmgMul } from './data/damage.ts';
import { materialMul } from './data/material.ts';
import { BUILD_NOISE } from './data/noise-carry.ts';
import { SETS } from './data/sets.ts';
import type { UnitKey } from './data/units.ts';
import { GARRISON } from './data/units.ts';
import { E, EV } from './events.ts';
import { DEV, G, gameOver } from './game-state.ts';
import { CELL, FLOW, gBld, gBlock, gClaim, HALF, inMap, LAYOUT, N, terrData, wallTouched } from './grid.ts';
import { flatCells } from './heights.ts';
import type { BuildingId, SoldierId } from './ids.ts';
import { noiseAt } from './noise.ts';
import { why } from './reason.ts';
import { leaveRubble } from './rubble.ts';
import { runBuilt, runLost } from './run-stats.ts';
import { setLive } from './sets.ts';
import { territoryUpdate } from './territory.ts';
import { Z, ZSTATE, zEach } from './zombies.ts';

/** Stats of a building at its current level: the def merged with its upgrade row. */
export type Stats = BuildingDef & Partial<Pick<LevelDef, 'model'>>;

export interface Building {
  /** index in BLD */
  id: BuildingId;
  def: BuildingDef;
  x: number;
  z: number;
  cells: number[];
  hp: number;
  mhp: number;
  lv: number;
  st: Stats;
  /** repair seconds left (0 = not repairing) */
  rep: number;
  alive: boolean;
  /** construction finished */
  done: boolean;
  prog: number;
  /** weapon cooldown s */
  cd: number;
  hitT: number;
  /** claimed tree cells (sawmill) */
  trees: number[];
  woodRate: number;
  queue: UnitKey[];
  /** training progress s */
  qt: number;
  rally: [number, number] | null;
  /** friendly soldier the rally follows (new units go to its live position; `rally` is the fallback once it dies) */
  rallyUnit: SoldierId | null;
  aimYaw: number;
  shotT: number;
  /** hp fraction kept when construction finishes */
  hpAtDone: number;
  /** s its rubble heap still blocks the cells after it was destroyed (rubble.ts) */
  rubble: number;
  /** heat taken from burning cells next to it (building-fire.ts); it catches fire at BLD_RULES.igniteHeat */
  heat: number;
  /** soldiers inside (garrison.ts); the first garN slots of the gar* columns (length def.garrison) are live */
  garN: number;
  /** per slot: UNIT_KEYS index, hp, kills, shot cooldown s */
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

const onSpot = { blocked: false, x: 0, z: 0, half: 0 };
function zombieOnSpot(i: number): void {
  if (
    Z.state[i] !== ZSTATE.dying &&
    Math.abs(Z.x[i] - onSpot.x) < onSpot.half &&
    Math.abs(Z.z[i] - onSpot.z) < onSpot.half
  )
    onSpot.blocked = true;
}

/** Why a footprint cell of this kind blocks a building. */
const BLOCKED_BY: Record<number, string> = {
  [CELL.tree]: why('tree'),
  [CELL.building]: why('occupied'),
  [CELL.water]: why('water'),
  [CELL.cliff]: why('cliff'),
  [CELL.rubble]: why('rubble'),
};
/** Why `def` can't be placed at fp, or ''. */
export function placeCheck(def: BuildingDef, fp: Footprint, ignoreCost = false): string {
  for (const c of fp.cells) {
    if (c < 0) return why('offMap');
    if (gBlock[c] !== CELL.free) return BLOCKED_BY[gBlock[c]] ?? why('occupied');
    if (def.key !== 'cc' && !terrData[c]) return why('outTerr');
  }
  if (!flatCells(fp.cells)) return why('notFlat');
  onSpot.blocked = false;
  onSpot.x = fp.cx;
  onSpot.z = fp.cz;
  onSpot.half = def.w / 2 + BLD_RULES.zombieClear;
  // the circle around the square's corners
  zEach(fp.cx, fp.cz, onSpot.half * Math.SQRT2, zombieOnSpot);
  if (onSpot.blocked) return why('zombieNear');
  if (!ignoreCost && !canAfford(def)) return why('noRes');
  return '';
}

/** Places a building (no checks); `instant` skips construction. */
export function placeBuilding(key: BuildingKey, x: number, z: number, instant = false): Building {
  const def: BuildingDef = BDEF[key];
  const fp = footprint(def, x, z);
  const b: Building = {
    id: BLD.length as BuildingId,
    def,
    x: fp.cx,
    z: fp.cz,
    cells: fp.cells,
    hp: instant ? def.hp : Math.max(1, def.hp * BLD_RULES.siteHp),
    mhp: def.hp,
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

/** Construction progress; hp grows with it. */
export function constructStep(b: Building, dt: number): void {
  const before = Math.floor(b.prog * BUILD_NOISE.steps);
  b.prog = Math.min(1, b.prog + dt / b.def.bt);
  if (G.night && Math.floor(b.prog * BUILD_NOISE.steps) !== before) noiseAt(b.x, b.z, BUILD_NOISE.loud);
  b.hp = Math.min(b.mhp, b.hp + (b.mhp * (1 - BLD_RULES.siteHp) * dt) / b.def.bt);
  if (b.def.wall) wallTouched(b.id);
  if (b.prog < 1) return;
  b.hpAtDone = b.hp / b.mhp;
  onBuildingDone(b);
}

/** Calls fn(c) for every map cell within sawmill reach of world (x, z), row by row. */
function eachSawCell(x: number, z: number, fn: (c: number) => void): void {
  eachDiscCell(N, Math.floor(x + HALF), Math.floor(z + HALF), BLD_RULES.sawReach, fn);
}

/** Trees in sawmill range not claimed by another sawmill. */
export function sawPreview(x: number, z: number, ignore = -1): number {
  let n = 0;
  eachSawCell(x, z, (c) => {
    if (gBlock[c] === CELL.tree && (gClaim[c] < 0 || gClaim[c] === ignore)) n++;
  });
  return n;
}

/** Adds unclaimed trees in reach to sawmill b, up to sawTrees (again when a neighbour frees some). */
export function sawClaim(b: Building): void {
  eachSawCell(b.x, b.z, (c) => {
    if (gBlock[c] !== CELL.tree || gClaim[c] >= 0 || b.trees.length >= BLD_RULES.sawTrees) return;
    gClaim[c] = b.id;
    b.trees.push(c);
  });
  b.woodRate = sawWoodRate(b.trees.length);
}

/** Wood per economy tick of a sawmill with `trees` trees in reach (it claims at most sawTrees of them). */
export function sawWoodRate(trees: number): number {
  const R = BLD_RULES;
  return Math.min(R.sawWood, Math.floor(Math.min(R.sawTrees, trees) / R.treesPerWood));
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

/**
 * Set by sim.ts to collapse.ts's `collapseAt` / `releaseHouse` (collapse.ts needs units.ts, which imports this module).
 */
export const BLD_HOOK: { collapse: (b: Building) => void; release: (b: Building, n: number, spread: number) => void } =
  {
    collapse: () => {},
    release: () => {},
  };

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
  runLost(!!b.def.wall);
  if (b.def.key === 'house') {
    const n = BLD_RULES.houseZombies;
    BLD_HOOK.release(b, n, BLD_RULES.houseSpread);
    G.infected += n;
  } else if (b.def.key === 'cc') gameOver(false);
}
