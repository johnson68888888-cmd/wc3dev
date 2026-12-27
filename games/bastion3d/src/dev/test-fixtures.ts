// Helpers for the Node rule tests: a quiet fresh game, stepping, free spots near a point, wall rings.

import { TAU } from '@wc3dev/core';
import { type Building, footprint, placeBuilding } from '../buildings/buildings.ts';
import { researchStep } from '../buildings/research.ts';
import { placeCheck } from '../buildings/tech.ts';
import { ARMY } from '../data/army.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import { HERO } from '../data/hero.ts';
import { DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import type { ResearchKey } from '../data/studies.ts';
import { UDEF, type UnitKey } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { heroUnit } from '../heroes/hero.ts';
import { command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { releaseSoldier, SOL, type Soldier, uSpawn } from '../units/units.ts';
import { computeFlow, nearestFree } from '../world/flow.ts';
import { CELL, cellIdx, cellX, cellZ, gBlock, gLevel, HALF, N } from '../world/grid.ts';
import { Z, type ZType, zIndex, zSpawn } from '../zombies/zombies.ts';

const STEP = 1 / SIM_HZ;

/** New game without dormant zombies or waves, rich enough to build anything. */
export function freshGame(noSoldiers = false, fog: 'on' | 'off' = 'on', map: MapSpec = DEFAULT_MAP): void {
  newGame(1, 1, { ...map, fog }, { ...DEFAULT_RULES, horde: 'off' });
  Z.n = 0;
  G.nextWave = 1e9;
  wallet(HUMAN).gold = 5000;
  wallet(HUMAN).wood = 5000;
  if (noSoldiers) for (const s of SOL) releaseSoldier(s);
  computeFlow();
}

/** Steps the sim for `sec` seconds, or until `until()` holds. Returns whether it held. `view` runs after each step. */
export function runSim(sec: number, until?: () => boolean, view?: (dt: number) => void): boolean {
  for (let t = 0; t < sec; t += STEP) {
    simStep(STEP);
    view?.(STEP);
    EV.clear();
    if (until?.()) return true;
  }
  return !!until?.();
}

/** The free cell centre nearest to (x, z). */
export function freeNear(x: number, z: number): [number, number] {
  const c = cellIdx(x, z);
  if (c >= 0 && gBlock[c] === CELL.free) return [x, z];
  const f = nearestFree(c);
  return f >= 0 ? [cellX(f), cellZ(f)] : [x, z];
}

/** A footprint centre near (x, z) whose cells are all free (ignores territory). */
export function freeNearFp(key: BuildingKey, x: number, z: number): [number, number] {
  const def = BDEF[key];
  for (let r = 0; r < 8; r += 0.5)
    for (let a = 0; a < TAU; a += 0.4) {
      const fp = footprint(def, x + Math.cos(a) * r, z + Math.sin(a) * r);
      if (fp.cells.every((c: number) => c >= 0 && gBlock[c] === CELL.free)) return [fp.cx, fp.cz];
    }
  return [x, z];
}

/** A legal spot (territory, free, affordable) on rings around the camp. */
export function findSpot(key: BuildingKey, r0 = 6): [number, number] {
  const def = BDEF[key];
  for (let r = r0; r < 22; r += 1)
    for (let a = 0; a < TAU; a += 0.25) {
      const fp = footprint(def, Math.cos(a) * r, Math.sin(a) * r);
      if (!placeCheck(HUMAN, def, fp)) return [fp.cx, fp.cz];
    }
  throw new Error(`no spot for ${key}`);
}

/** Finished walls on the border of a cell rectangle (inclusive), skipping occupied cells and `gap` cells. */
export function wallRing(
  key: 'wall' | 'swall',
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  gap?: (x: number, z: number) => boolean,
): Building[] {
  const out: Building[] = [];
  for (let x = x0; x <= x1; x++)
    for (let z = z0; z <= z1; z++) {
      if (x !== x0 && x !== x1 && z !== z0 && z !== z1) continue;
      if (gap?.(x, z)) continue;
      if (gBlock[z * N + x] !== CELL.free) continue;
      out.push(placeBuilding(key, x - HALF + 0.5, z - HALF + 0.5, true));
    }
  return out;
}

/** A legal spot for `key` touching the footprint of building `b` (side by side). */
function spotBeside(key: BuildingKey, b: Building): [number, number] {
  const def = BDEF[key];
  const d = (b.def.w + def.w) / 2;
  for (const [dx, dz] of [
    [d, 0],
    [-d, 0],
    [0, d],
    [0, -d],
    [d, d],
    [-d, d],
    [d, -d],
    [-d, -d],
  ]) {
    const fp = footprint(def, b.x + dx, b.z + dz);
    if (!placeCheck(HUMAN, def, fp)) return [fp.cx, fp.cz];
  }
  throw new Error(`no spot for ${key} beside ${b.def.key}`);
}

/** A fresh game with a finished altar, a finished shop beside it and the hero summoned (it stands by both). */
export function withHero(unit: UnitKey = 'hero'): { altar: Building; shop: Building; hero: Soldier } {
  freshGame();
  const altar = placeBuilding('altar', ...findSpot('altar'), true);
  const shop = placeBuilding('shop', ...spotBeside('shop', altar), true);
  if (command({ t: 'train', id: altar.id, unit })) throw new Error('summon refused');
  runSim(UDEF[unit].bt + 0.5);
  const hero = heroUnit();
  if (!hero) throw new Error('no hero');
  return { altar, shop, hero };
}

/** Raises the hero to level lv (xp from the table) and lets the sim apply it. */
export function toLevel(lv: number): void {
  G.hero.xp = lv > 1 ? HERO.xpTo[lv - 2] : 0;
  runSim(0.1);
  if (G.hero.level !== lv) throw new Error(`hero level ${G.hero.level}, want ${lv}`);
}

/** An awake zombie at (x, z) too tough to die in the test, indexed for queries; its row. */
export function dummy(x: number, z: number, type: ZType = ZTYPE.fat): number {
  const i = zSpawn(type, x, z, true);
  Z.hp[i] = Z.mhp[i] = 1e6;
  zIndex();
  return i;
}

/** Frees the map (no trees, buildings or cliffs) within r m of (x, z), so sight is a plain disc there. */
export function openGround(x: number, z: number, r: number): void {
  for (let dz = -r; dz <= r; dz++) {
    for (let dx = -r; dx <= r; dx++) {
      const ix = Math.floor(x + dx + HALF);
      const iz = Math.floor(z + dz + HALF);
      if (ix < 0 || iz < 0 || ix >= N || iz >= N) continue;
      const c = iz * N + ix;
      if (gBlock[c] !== CELL.water) gBlock[c] = CELL.free;
      gLevel[c] = 0;
    }
  }
}

/** Enough standing rangers that L4 recruiting keeps to its own purse (a thin army may draw on the city share). */
export function standingArmy(): void {
  const n = ARMY.floor + ARMY.floorPerWave * G.wave;
  G.popCap[HUMAN] += n * UDEF.ranger.pop;
  for (let i = 0; i < n; i++) uSpawn('ranger', 0, 6);
}

// Advance only the research clock for tests that isolate construction and economy from combat.
export function completeStudy(key: ResearchKey): void {
  const j = G.research.find((j) => j.key === key);
  if (!j) throw Error(`Missing research job ${key}`);
  G.time = j.end;
  researchStep(0);
}
