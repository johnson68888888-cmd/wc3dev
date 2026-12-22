// The horde commander (design/faction-ai.md 6.3): on from 困难 or by the world rule, sends waves at the weakest side it
// knows, keeps to the map's open sides, feints early, holds its mains outside the guns' reach and then charges.
import { expect, test } from 'vitest';
import { BLD, type Building, placeBuilding } from '../buildings/buildings.ts';
import { HORDE } from '../data/ai.ts';
import { FACTION } from '../data/factions.ts';
import { WAVE_DEF as W } from '../data/game.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { DEFAULT_RULES, type HordeMode } from '../data/rules.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { CMD, command } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { reasonKey } from '../sim/reason.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { fDist } from '../world/flow.ts';
import { CAMP, cellIdx } from '../world/grid.ts';
import { computeSideCells } from '../zombies/wave-sides.ts';
import { waveClock } from '../zombies/waves.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import type { Horde } from './faction-state.ts';
import { SIDE_FIRE, senseArmy, senseSeen, senseSides } from './horde-sense.ts';
import { hordePlan, planMains } from './horde-wave.ts';

const rules = (horde: HordeMode) => ({ ...DEFAULT_RULES, horde });
const cmdr = (): Horde => G.factions[FACTION.horde].horde as Horde;

/** A hard game with no sleepers and no wave due; towers east of the command centre, finished. */
function hardGame(seed: number, towers = 3): Building[] {
  newGame(1.5, seed, DEFAULT_MAP, rules('commander'));
  Z.n = 0;
  zIndex();
  G.nextWave = 1e9;
  const out: Building[] = [];
  for (let k = 0; k < towers; k++)
    out.push(placeBuilding('tower', ...freeNearFp('tower', CAMP.x + 12, CAMP.z + (k - 1) * 6), true));
  computeSideCells();
  return out;
}

test('the commander is active on normal under 随难度, and the world rule overrides the difficulty', () => {
  newGame(1, 1);
  expect(G.factions[FACTION.horde].horde?.full).toBe(true);
  newGame(1.5, 1);
  expect(G.factions[FACTION.horde].horde).not.toBeNull();
  newGame(1, 1, DEFAULT_MAP, rules('commander'));
  expect(G.factions[FACTION.horde].horde).not.toBeNull();
  newGame(2.2, 1, DEFAULT_MAP, rules('off'));
  expect(G.factions[FACTION.horde].horde).toBeNull();
});

test('only the horde faction issues the commander commands, and it issues no player command', () => {
  hardGame(1);
  expect(reasonKey(command({ t: 'horde', op: 'charge', sq: 0 }))).toBe('notYours');
  expect(reasonKey(CMD.exec(G, { t: 'callWave', f: FACTION.horde }) ?? '')).toBe('notYours');
});

test('it knows a building only once a horde zombie came near it (困难)', () => {
  const [t] = hardGame(2);
  senseSides(cmdr());
  expect(SIDE_FIRE[0]).toBe(0);
  zSpawn(ZTYPE.walker, t.x + HORDE.see - 2, t.z, true, 1);
  zIndex();
  senseSeen(cmdr());
  senseSides(cmdr());
  expect(cmdr().seen[t.id]).toBe(1);
  expect(SIDE_FIRE[0]).toBeGreaterThan(0);
});

test('a wave comes from the side whose known guns are weakest', () => {
  for (let seed = 1; seed <= 6; seed++) {
    hardGame(seed);
    for (const b of BLD) if (b.def.key === 'tower') zSpawn(ZTYPE.walker, b.x + 4, b.z, true, 1);
    zIndex();
    senseSeen(cmdr());
    hordePlan(1, false);
    expect(planMains()[0]).not.toBe(0); // the towers stand east
  }
});

test('it remembers where it saw the army, fading, and the next wave goes round it', () => {
  for (let seed = 1; seed <= 6; seed++) {
    hardGame(seed, 0);
    for (const s of SOL) s.alive = false;
    for (let k = 0; k < 8; k++) uSpawn('ranger', CAMP.x - 24, CAMP.z + k - 4);
    zSpawn(ZTYPE.walker, CAMP.x - 30, CAMP.z, true, 1);
    zIndex();
    const h = cmdr();
    senseArmy(h);
    expect(h.army[1]).toBeGreaterThan(0);
    expect(h.army[0] + h.army[2] + h.army[3]).toBe(0);
    const seen = h.army[1];
    Z.n = 0;
    zIndex();
    senseArmy(h);
    expect(h.army[1]).toBeCloseTo(seen * HORDE.armyKeep);
    hordePlan(1, false);
    expect(planMains()[0]).not.toBe(1); // the army stood west
  }
});

test("it keeps to the map's open sides", () => {
  hardGame(3, 0);
  LAYER.doc = { waveSides: [2, 3] } as unknown as typeof LAYER.doc;
  try {
    for (const k of [1, 3, 6, G.rules.waves]) {
      const sides = hordePlan(k, k >= G.rules.waves) ?? [];
      expect(sides.length).toBeGreaterThan(0);
      for (const s of sides) expect([2, 3]).toContain(s);
    }
  } finally {
    LAYER.doc = null;
  }
});

test('a feint arrives in the first part of the wave and does not wait; mains hold', () => {
  hardGame(4, 0);
  let feints = 0;
  for (let k = HORDE.feintFrom; k < G.rules.waves; k++) {
    G.spawnQ.length = 0;
    G.wave = k - 1;
    G.nextWave = G.time;
    waveClock();
    const h = cmdr();
    const feint = G.spawnQ.filter((q) => q.sq && !h.sq[q.sq - 1].hold);
    const mains = G.spawnQ.filter((q) => q.sq && h.sq[q.sq - 1].hold);
    expect(mains.length).toBeGreaterThan(0);
    if (!feint.length) continue;
    feints++;
    const spread = W.spread.base + k * W.spread.perWave;
    for (const q of feint) expect(q.t - G.time).toBeLessThanOrEqual(spread * HORDE.feintSpread + 1e-3);
    expect(feint.length / G.spawnQ.length).toBeLessThan(HORDE.feintShare + 0.02);
  }
  expect(feints).toBeGreaterThan(0);
});

/** Holding zombies at their rally cell, and how many of them stand outside the tower's range. */
function heldAt(t: { x: number; z: number; st: { range?: number } }): [number, number] {
  let held = 0;
  let outside = 0;
  for (let i = 0; i < Z.n; i++) {
    const q = Z.sq[i];
    const c = cellIdx(Z.x[i], Z.z[i]);
    const sq = q ? cmdr().sq[q - 1] : undefined;
    if (!sq?.hold || c < 0 || fDist[c] > sq.rally) continue;
    held++;
    if (Math.hypot(Z.x[i] - t.x, Z.z[i] - t.z) > (t.st.range ?? 0)) outside++;
  }
  return [held, outside];
}

test('mains gather outside the known guns, then charge', () => {
  const [t] = hardGame(5, 1);
  zSpawn(ZTYPE.walker, t.x + 4, t.z);
  zIndex();
  senseSeen(cmdr());
  Z.n = 0;
  zIndex();
  G.nextWave = G.time;
  let held = 0;
  let outside = 0;
  let charged = 0;
  for (let s = 0; s < 90 * SIM_HZ && !charged; s++) {
    simStep(1 / SIM_HZ);
    for (let e = 0; e < EV.n; e++) if (EV.kind[e] === E.hordeCharge) charged++;
    EV.clear();
    if (s % SIM_HZ) continue;
    const [h, o] = heldAt(t);
    held += h;
    outside += o;
  }
  expect(held).toBeGreaterThan(0);
  expect(outside / held).toBeGreaterThan(0.8);
  expect(charged).toBeGreaterThan(0);
  expect(runSim(60, () => BLD.some((b) => b.alive && b.hp < b.mhp))).toBe(true);
});

test('fixed waves (世界规则 off) queue no squads', () => {
  newGame(1.5, 6, DEFAULT_MAP, rules('off'));
  G.nextWave = G.time;
  waveClock();
  expect(G.spawnQ.length).toBeGreaterThan(0);
  expect(G.spawnQ.every((q) => q.sq === undefined)).toBe(true);
});
