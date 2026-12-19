// Building fire: burning cells (flare patches, burning trees, other burning buildings) next to a flammable building
// heat it; at BLD_RULES.igniteHeat it burns, losing hp until the hp fraction where the view shows its flame (wood in
// FIRE_THROUGH burns on until it falls), and its cells keep lighting the trees and buildings around it
// (fire-spread.ts). Rain slows the heating, and so does wetness.
import { BLD, type Building, bDestroy } from '../buildings/buildings.ts';
import { BLD_RULES } from '../data/building-rules.ts';
import { FIRE, FIRE_THROUGH } from '../data/fire.ts';
import { materialAt } from '../data/material.ts';
import { FIRE_SPREAD_MUL } from '../data/rules.ts';
import { WEATHER_SIM } from '../data/weather-sim.ts';
import { WET_RULE } from '../data/wetness.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN, isAlly } from '../sim/faction.ts';
import { DEV, G } from '../sim/game-state.ts';
import { gFire, N, wallHpChanged } from '../world/grid.ts';
import { crossesFireTick, GROUND_TICKS } from './fire-spread.ts';

const flammable = (b: Building): number => b.st.flammable ?? 0;

/** Flesh's own burn per s, on top of the fire's (a share of max hp, any hp). */
const fleshDps = (b: Building): number => (b.def.burnPct ?? 0) * b.mhp;

/** Burn-through dps of b below the hp floor; 0 for buildings that never fall to fire (stone, wood not listed). */
const throughDps = (b: Building): number =>
  materialAt(b.def.key, b.lv) === 'wood'
    ? ((FIRE_THROUGH as Partial<Record<string, { dps: number }>>)[b.def.key]?.dps ?? 0)
    : fleshDps(b);

/** A building burns while its footprint cells are lit (the cells are saved, so no extra state). */
export const bBurning = (b: Building): boolean => gFire[b.cells[0]] > 0;

/** Burning cells in the ring of cells around b's footprint. */
function burningRing(b: Building): number {
  const w = b.def.w;
  const lit = (x: number, z: number) => litCell(x, z, b.f === HUMAN);
  const x0 = (b.cells[0] % N) - 1;
  const z0 = Math.floor(b.cells[0] / N) - 1;
  let n = 0;
  for (let k = 0; k < w + 2; k++) {
    n += lit(x0 + k, z0) + lit(x0 + k, z0 + w + 1);
    if (k > 0 && k <= w) n += lit(x0, z0 + k) + lit(x0 + w + 1, z0 + k);
  }
  return n;
}

const litCell = (x: number, z: number, mine: boolean): number =>
  +(x >= 0 && z >= 0 && x < N && z < N && gFire[z * N + x] > 0 && (!mine || !G.contained[z * N + x]));

function burn(b: Building): void {
  for (let i = 0; i < b.cells.length; i++) gFire[b.cells[i]] = GROUND_TICKS;
  if (DEV.god && isAlly(HUMAN, b.f)) return;
  const floor = b.mhp * BLD_RULES.ignite;
  const through = throughDps(b);
  const dmg =
    b.hp > floor
      ? Math.min(b.hp - floor, BLD_RULES.burnDps * flammable(b) * FIRE.tick) + fleshDps(b) * FIRE.tick
      : Math.min(b.hp, through * FIRE.tick);
  if (dmg <= 0) return;
  b.hp -= dmg;
  b.hitT = G.time;
  if (b.def.wall) wallHpChanged(b.id);
  EV.emit(E.bldHit, b.x, 0, b.z, dmg, b.id);
  if (b.hp <= 0) bDestroy(b);
}

/** Sets b alight (zombie fire, or heat from the ring): its cells burn from the next fire tick on. */
export function igniteBuilding(b: Building): void {
  if (!flammable(b)) return;
  b.heat = 0;
  burn(b);
}

/** One fire tick of building b. */
function tickBuilding(b: Building, heatMul: number): void {
  if (b.hp <= b.mhp * BLD_RULES.ignite && throughDps(b) === 0) {
    b.heat = 0;
    return;
  }
  if (bBurning(b)) {
    burn(b);
    return;
  }
  const n = burningRing(b);
  if (n === 0) {
    b.heat = Math.max(0, b.heat - BLD_RULES.cool * FIRE.tick);
    return;
  }
  b.heat += flammable(b) * BLD_RULES.heatRate * n * FIRE.tick * heatMul;
  if (b.heat < BLD_RULES.igniteHeat) return;
  igniteBuilding(b);
}

/** Per step: on each fire tick, heats and burns the flammable finished buildings. */
export function buildingFireStep(dt: number): void {
  if (!crossesFireTick(dt)) return;
  const heatMul =
    WEATHER_SIM[G.map.weather].fireHeat * (1 - WET_RULE.heat * G.wet) * FIRE_SPREAD_MUL[G.rules.fireSpread];
  for (let i = 0; i < BLD.length; i++) {
    const b = BLD[i];
    if (b.alive && b.done && flammable(b) > 0) tickBuilding(b, heatMul);
  }
}
