// Building sim: placement, construction, sawmills, territory, damage, destruction. No three / DOM.
import { BDEF, type BuildingDef, type BuildingKey, type LevelDef } from './data/buildings.ts';
import type { UnitKey } from './data/units.ts';
import { E, EV } from './events.ts';
import { G, gameOver } from './game-state.ts';
import { FLOW, gBld, gBlock, gClaim, HALF, inMap, LAYOUT, N, terrData } from './grid.ts';
import { SR } from './sim-rng.ts';
import { Z, zEach, zSpawn } from './zombies.ts';

/** Stats of a building at its current level: the def merged with its upgrade row. */
export type Stats = BuildingDef & Partial<Pick<LevelDef, 'model'>>;

export interface Building {
  /** index in BLD */
  id: number;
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
  aimYaw: number;
  shotT: number;
  /** hp fraction kept when construction finishes */
  hpAtDone: number;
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
/** Footprint of `def` centred near world (x, z), snapped to cells. */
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
  if (Z.state[i] < 2 && Math.abs(Z.x[i] - onSpot.x) < onSpot.half && Math.abs(Z.z[i] - onSpot.z) < onSpot.half)
    onSpot.blocked = true;
}

/** Why `def` can't be placed at fp, or ''. */
export function placeCheck(def: BuildingDef, fp: Footprint, ignoreCost = false): string {
  for (const c of fp.cells) {
    if (c < 0) return '超出地图';
    if (gBlock[c] === 1) return '有树木';
    if (gBlock[c] === 2) return '被占用';
    if (def.key !== 'cc' && !terrData[c]) return '不在领地内';
  }
  onSpot.blocked = false;
  onSpot.x = fp.cx;
  onSpot.z = fp.cz;
  onSpot.half = def.w / 2 + 0.3;
  zEach(fp.cx, fp.cz, def.w * 0.75 + 0.5, zombieOnSpot);
  if (onSpot.blocked) return '有僵尸';
  if (!ignoreCost && !canAfford(def)) return '资源不足';
  return '';
}

/** Places a building (no checks); `instant` skips construction. */
export function placeBuilding(key: BuildingKey, x: number, z: number, instant = false): Building {
  const def: BuildingDef = BDEF[key];
  const fp = footprint(def, x, z);
  const b: Building = {
    id: BLD.length,
    def,
    x: fp.cx,
    z: fp.cz,
    cells: fp.cells,
    hp: instant ? def.hp : Math.max(1, def.hp * 0.1),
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
    aimYaw: 0,
    shotT: -99,
    hpAtDone: 1,
  };
  BLD.push(b);
  for (const c of fp.cells) {
    gBlock[c] = 2;
    gBld[c] = b.id;
  }
  LAYOUT.ver++;
  if (def.wall) LAYOUT.wallVer++;
  if (!instant) EV.emit(E.placed, b.x, 0, b.z, 0, b.id);
  else onBuildingDone(b);
  FLOW.dirty = true;
  return b;
}

function onBuildingDone(b: Building): void {
  b.done = true;
  b.prog = 1;
  b.hp = Math.max(b.hp, b.mhp * b.hpAtDone);
  if (b.def.wall) LAYOUT.wallVer++;
  if (b.def.key === 'saw') sawClaim(b);
  if (b.def.terr) territoryUpdate();
  G.dirtyEco = true;
}

/** Construction progress; hp grows with it. */
export function constructStep(b: Building, dt: number): void {
  b.prog = Math.min(1, b.prog + dt / b.def.bt);
  b.hp = Math.min(b.mhp, b.hp + (b.mhp * 0.9 * dt) / b.def.bt);
  if (b.def.wall) LAYOUT.wallVer++;
  if (b.prog < 1) return;
  b.hpAtDone = b.hp / b.mhp;
  onBuildingDone(b);
}

/** Calls fn(c) for every map cell within 9 cells of world (x, z), centre cell first row first. */
function eachSawCell(x: number, z: number, fn: (c: number) => void): void {
  const ix = Math.floor(x + HALF);
  const iz = Math.floor(z + HALF);
  for (let dz = -9; dz <= 9; dz++)
    for (let dx = -9; dx <= 9; dx++) {
      if (dx * dx + dz * dz > 81 || !inMap(ix + dx, iz + dz)) continue;
      fn((iz + dz) * N + ix + dx);
    }
}

/** Trees in sawmill range not claimed by another sawmill. */
export function sawPreview(x: number, z: number, ignore = -1): number {
  let n = 0;
  eachSawCell(x, z, (c) => {
    if (gBlock[c] === 1 && (gClaim[c] < 0 || gClaim[c] === ignore)) n++;
  });
  return n;
}

function sawClaim(b: Building): void {
  b.trees = [];
  eachSawCell(b.x, b.z, (c) => {
    if (gBlock[c] !== 1 || gClaim[c] >= 0 || b.trees.length >= 32) return;
    gClaim[c] = b.id;
    b.trees.push(c);
  });
  b.woodRate = Math.min(8, Math.floor(b.trees.length / 4));
}

/** Recomputes the territory mask from finished buildings. */
export function territoryUpdate(): void {
  terrData.fill(0);
  for (const b of BLD) {
    if (!b.alive || !b.done || !b.def.terr) continue;
    const r = b.def.terr + b.def.w / 2;
    const ix = Math.floor(b.x + HALF);
    const iz = Math.floor(b.z + HALF);
    const R2 = r * r;
    for (let dz = -Math.ceil(r); dz <= r; dz++)
      for (let dx = -Math.ceil(r); dx <= r; dx++) {
        if (dx * dx + dz * dz > R2 || !inMap(ix + dx, iz + dz)) continue;
        terrData[(iz + dz) * N + ix + dx] = 255;
      }
  }
  LAYOUT.terrVer++;
}

// ---------------------------------------------------------------- damage / destruction
export function bDamage(b: Building, dmg: number): void {
  if (!b.alive) return;
  b.hp -= dmg;
  b.hitT = G.time;
  if (b.def.wall) LAYOUT.wallVer++;
  EV.emit(E.bldHit, b.x, 0, b.z, dmg, b.id);
  if (b.def.wall && b.mhp - b.hp > 0) FLOW.soft = true; // wall cost depends on hp
  if (b.hp <= 0) bDestroy(b);
}

/** Removes b from the map; `quiet` (new game) skips events and consequences (house zombies, defeat). */
export function bDestroy(b: Building, quiet = false): void {
  if (!b.alive) return;
  b.alive = false;
  b.hp = 0;
  for (const c of b.cells) {
    gBlock[c] = 0;
    gBld[c] = -1;
  }
  LAYOUT.ver++;
  for (const c of b.trees) if (gClaim[c] === b.id) gClaim[c] = -1;
  b.trees = [];
  if (b.def.wall) LAYOUT.wallVer++;
  FLOW.dirty = true;
  if (b.done && b.def.terr) territoryUpdate();
  G.dirtyEco = true;
  if (quiet) return;
  EV.emit(E.bldDestroyed, b.x, 0, b.z, 0, b.id);
  if (b.def.key === 'house') {
    for (let k = 0; k < 4; k++) zSpawn(0, b.x + (SR.buildings() - 0.5) * 2.4, b.z + (SR.buildings() - 0.5) * 2.4, true);
    G.infected += 4;
  } else if (b.def.key === 'cc') gameOver(false);
}

/** Longest wall line, in cells. */
export const WALL_LINE_MAX = 200;

/** Cells of a straight wall line from cell (ax, az) to (bx, bz) as x, z pairs into `out`; returns the count. */
export function wallLine(ax: number, az: number, bx: number, bz: number, out: Int32Array): number {
  const dx = Math.abs(bx - ax);
  const dz = Math.abs(bz - az);
  const sx = Math.sign(bx - ax);
  const sz = Math.sign(bz - az);
  let x = ax;
  let z = az;
  let ix = 0;
  let iz = 0;
  let n = 0;
  out[n++] = x;
  out[n++] = z;
  while ((ix < dx || iz < dz) && n < WALL_LINE_MAX * 2) {
    if (iz >= dz || (ix < dx && (0.5 + ix) / dx < (0.5 + iz) / dz)) {
      x += sx;
      ix++;
    } else {
      z += sz;
      iz++;
    }
    out[n++] = x;
    out[n++] = z;
  }
  return n / 2;
}
