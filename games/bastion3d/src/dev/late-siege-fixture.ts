// A scripted late battle for profiling and replay tests. No new rules or automatic grants in a match.
import { TAU } from '@wc3dev/core';
import { musterSpires } from '../arcane/spire-roll.ts';
import { SPIRES } from '../arcane/spires.ts';
import { BLD, footprint, placeBuilding } from '../buildings/buildings.ts';
import { ownX, ownZ, through } from '../calamity/lens.ts';
import { kindred } from '../calamity/war-mind.ts';
import { SPIRE_KEYS } from '../data/arcane-spires.ts';
import { BDEF, type BuildingKey } from '../data/buildings.ts';
import { GUN_KEYS, PLANT_KEYS } from '../data/sky-grid.ts';
import { BOOST_KINDS } from '../data/unit-boost.ts';
import { command } from '../sim/commands.ts';
import { EV } from '../sim/events.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { gridStep } from '../sky/grid.ts';
import { setUnitBoost } from '../units/army-boost.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { computeFlow } from '../world/flow.ts';
import { CAMP, CELL, cellIdx, gBlock } from '../world/grid.ts';
import { MAXZ, Z, Z_IDS, ZS, zCount, zIndex, zSpawn } from '../zombies/zombies.ts';
import { type StressMode, stressArmy, stressBoosts, stressEnemies } from './army-stress.ts';
import { hasten, openGame, pass } from './seal-fixture.ts';

const COMMON = ['tower', 'ballista', 'catapult', 'frost'] as const;
type District = 'mixed' | 'common' | 'mech' | 'arcane' | 'bare';
export interface LateSiege {
  enemies: number;
  soldiers: number;
  five: boolean;
  deputy?: boolean;
  district: District;
  rows: number;
  wide?: boolean;
  counter?: boolean;
  mode?: StressMode;
}

// Walk around a ring until the whole footprint is clear. Never overwrite an occupied cell or an obstacle.
function add(key: BuildingKey, start: number, r: number): void {
  for (let k = 0; k < 2600; k++) {
    const angle = start + k * 2.399963229728653;
    const d = Math.abs(r + (k % 2 ? 1 : -1) * Math.floor(k / 48));
    const x = CAMP.x + d * Math.sin(angle);
    const z = CAMP.z + d * Math.cos(angle);
    const { cells } = footprint(BDEF[key], x, z);
    if (cells.every((c) => c >= 0 && gBlock[c] === CELL.free)) {
      placeBuilding(key, x, z, true);
      return;
    }
  }
  throw new Error(`No free footprint for ${key}`);
}

function city({ district, rows }: LateSiege): void {
  G.projects = { tower: 3, ballista: 2, catapult: 2, cc: 3 };
  G.tech.fort = G.tech.weapon = 3;
  const plan: BuildingKey[] = [];
  if (district === 'mixed' || district === 'mech') plan.push(...GUN_KEYS);
  if (district === 'mixed' || district === 'arcane') plan.push(...SPIRE_KEYS);
  if (district === 'mixed' || district === 'common') plan.push(...COMMON);
  if (district === 'mixed' || district === 'mech') {
    const supplies: BuildingKey[] = [...PLANT_KEYS, ...Array<BuildingKey>(Math.ceil(2.4 * rows)).fill('storm-reactor')];
    for (let i = 0; i < supplies.length; i++) add(supplies[i], (i * TAU) / supplies.length, 12);
  }
  for (let k = 0; k < rows; k++)
    for (let i = 0; i < plan.length; i++) add(plan[i], ((i + k / rows) * TAU) / plan.length, 22 + 4 * k);
  computeFlow();
}

// Install these only after the opposing armies arrive, avoiding a free volley during the time skip.
function counterFire(rows: number): void {
  const siege = ['D03', 'D04', 'D05'] as const;
  const count = 12 * rows;
  const first = BLD.length;
  for (let i = 0; i < count; i++) add(siege[i % siege.length], (i * TAU) / count, 34 + (i % 3) * 2);
  // The opening frozen frame precedes the next scouting tick. Load the towers before firing begins.
  if (G.map.fog === 'off') for (let i = first; i < BLD.length; i++) BLD[i].seen = true;
  computeFlow();
}

function assault(five: boolean): void {
  if (!five) {
    for (const c of G.unsealed.cradles) c.until = 1e9;
    return;
  }
  for (const c of G.unsealed.cradles) hasten(c, 7);
  if (!pass(240, () => G.unsealed.storms > 0)) throw new Error('No assault');
}

function approach(): void {
  // Fast-forward just the march across the 512 m map. Keep the real duties, target logic and skill clocks.
  for (const [i, boss] of kindred().entries()) {
    const a = (TAU * i) / 5;
    through(boss.hand.lens, () => {
      const [x, z] = field(CAMP.x + Math.sin(a) * 34, CAMP.z + Math.cos(a) * 34);
      boss.x = ownX(x);
      boss.z = ownZ(z);
      boss.yaw = a + Math.PI;
    });
  }
}

// Spread bodies around obstacles without pushing them through buildings or spending any game random draws.
function field(x: number, z: number): [number, number] {
  for (let k = 0; k < 800; k++) {
    const d = Math.sqrt(k);
    const a = k * 2.399963229728653;
    const px = x + d * Math.cos(a);
    const pz = z + d * Math.sin(a);
    if (gBlock[cellIdx(px, pz)] === CELL.free) return [px, pz];
  }
  throw new Error('No free space on the siege field');
}

export function lateSiege(o: LateSiege): void {
  openGame(1.5, 3, { size: 'vast', trees: 'sparse' });
  // Let the five assemble first. Deep batteries could otherwise kill them before the timed sample.
  assault(o.five);
  city(o);
  if (o.counter) counterFire(o.rows);
  gridStep(0);
  musterSpires();
  // An established battery: allow the 45 s obelisks to cast in the opening 12 s sample.
  for (const s of SPIRES) if (s.id === 'T07') s.charge = 0.9;
  if (o.five) approach();
  deployRanks(o);
  zIndex();
  zCount();
  if (o.deputy) {
    const fail = command({ t: 'deputy', level: 4, on: true });
    if (fail) throw Error(fail);
  }
  EV.clear();
}

function deployRanks(o: LateSiege): void {
  const mode = o.mode ?? 'storm';
  if (mode !== 'plain') {
    const boosts = stressBoosts(mode === 'storm');
    for (const key of BOOST_KINDS) setUnitBoost(key, boosts[key]);
  }
  for (const [key, x, z] of stressArmy(o.soldiers, mode)) {
    const k = 1 + 18 / Math.hypot(x, z);
    uSpawn(key, ...field(CAMP.x + x * k, CAMP.z + z * k));
  }
  for (const [type, x, z, hp] of stressEnemies(o.enemies, mode)) {
    const d = Math.hypot(x, z);
    const k = (32 + 0.61 * (d - 17)) / d;
    // Keep the outer ranks above the HUD at the far camera. The central ring, field of view and HUD stay intact.
    const stretch = o.wide ? 1 + (0.5 * (d - 17)) / 38 : 1;
    const i = zSpawn(type, ...field(CAMP.x + x * k * stretch, CAMP.z + (z * k) / stretch), true, 1);
    if (i < 0) throw new Error('Enemy capacity exceeded');
    Z.hp[i] = Z.mhp[i] = hp;
  }
}

/** Stress mode only. Maintain both lines between blows to sample repeated big spells. */
function holdLines(): void {
  for (const b of BLD) if (b.alive) b.hp = b.mhp;
  for (const s of SOL) if (s.alive) s.hp = s.def.hp;
  for (const m of kindred()) m.hp = m.full;
}

/** Keep a reserve coming from outside the towers for an endurance run. Use ids for spacing so a save can resume it. */
function reserves(target: number): number {
  // Fallen bodies still occupy rows. Wait for them to sink if the store is full.
  const count = Math.min(target - ZS.active, MAXZ - Z.n);
  for (let j = 0; j < count; j++) {
    const k = Z_IDS.next;
    const a = k * 2.399963229728653;
    const r = 42 + (k % 11);
    const i = zSpawn(k % 11 ? 0 : k % 2 ? 2 : 1, ...field(CAMP.x + r * Math.cos(a), CAMP.z + r * Math.sin(a)), true, 1);
    if (i < 0) throw Error('Crowd full while bringing up reserves');
    Z.hp[i] = Z.mhp[i] = 3500;
  }
  return Math.max(0, count);
}

export function lateStep(hold = true, target = 0): number {
  EV.clear();
  if (hold) holdLines();
  const added = target ? reserves(target) : 0;
  simStep(1 / SIM_HZ);
  // A spell can kill after zUpdate counted its row. Reserves must see the same count with and without loadGame.
  if (target) zCount();
  return added;
}
