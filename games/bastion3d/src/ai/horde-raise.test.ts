// The horde raises its own buildings with essence (design/horde-buildings.md 5): bone-spike towers at a nest that is
// hit, a spawning pool from wave 3, a new nest reached by a rot lane (warned, rooted where the lane ends, dropped
// when its nest falls); and buys troops at its nests when a wave starts. A game saved mid-lane goes on unchanged.

import { expect, test } from 'vitest';
import { BLD, type Building, bDestroy, footprint } from '../buildings/buildings.ts';
import { buildCheck } from '../buildings/tech.ts';
import { BDEF } from '../data/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { RAISE, TROOPS } from '../data/horde-buildings.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { loadGame, type Save, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { E, EV } from '../sim/events.ts';
import { holds } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { CAMP, cellIdx, terrData } from '../world/grid.ts';
import { horde } from './horde-state.ts';
import { nestTroops } from './horde-troops.ts';

const H = FACTION.horde;
const mine = (key: string): Building[] => BLD.filter((b) => b.alive && b.f === H && b.def.key === key);
const nests = (): Building[] => BLD.filter((b) => b.alive && b.f === H && b.def.terr > 0);

/** A nightmare game with no wave due and `essence` in the horde's wallet. */
function nightmare(essence: number, seed = 3): void {
  newGame(2.2, seed);
  G.nextWave = 1e9;
  wallet(H).essence = essence;
}

test('a nest that is hit grows bone-spike towers, at most RAISE.spikes, away from the player', () => {
  nightmare(400);
  const n = mine('nest')[0] as Building;
  n.hitT = G.time;
  runSim(8);
  const spikes = mine('spike').filter((b) => Math.hypot(b.x - n.x, b.z - n.z) < n.def.terr + 3);
  expect(spikes.length).toBeGreaterThan(0);
  expect(spikes.length).toBeLessThanOrEqual(RAISE.spikes);
  for (const s of spikes) expect(Math.hypot(s.x - CAMP.x, s.z - CAMP.z)).toBeGreaterThan(40);
  expect(wallet(H).essence).toBeLessThan(400);
});

test('a spawning pool grows by a nest from wave RAISE.poolWave on, not before', () => {
  nightmare(110);
  runSim(6);
  expect(mine('pool')).toHaveLength(0);
  nightmare(110);
  G.wave = RAISE.poolWave;
  runSim(6);
  expect(mine('pool').length).toBeGreaterThan(0);
});

test('a new nest: a warned rot lane grows out, blocks player building, and the nest roots where it ends', () => {
  nightmare(1000);
  const before = nests().length;
  let warned = 0;
  const seen = (): void => {
    for (let i = 0; i < EV.n; i++) if (EV.kind[i] === E.rotSpread) warned++;
  };
  runSim(8, () => !!horde()?.lane, seen);
  const l = horde()?.lane;
  expect(l).not.toBeNull();
  expect(warned).toBe(1);
  if (!l) return;
  expect(Math.hypot(l.x - CAMP.x, l.z - CAMP.z)).toBeGreaterThanOrEqual(RAISE.ccGap);
  runSim(l.d / 2);
  const src = BLD[l.src] as Building;
  const mid = { x: (src.x + l.x) / 2, z: (src.z + l.z) / 2 };
  expect(holds(terrData, cellIdx(mid.x, mid.z), H)).toBe(true);
  const fp = footprint(BDEF.house, mid.x, mid.z);
  expect(buildCheck(0, BDEF.house, fp)).not.toBe('');
  const spot = { x: l.x, z: l.z };
  runSim(l.d - l.len + 3, () => horde()?.lane !== l);
  expect(horde()?.lane).not.toBe(l);
  expect(nests().length).toBe(before + 1);
  const grown = nests().find((b) => !b.done) as Building;
  expect(Math.hypot(grown.x - spot.x, grown.z - spot.z)).toBeLessThan(1);
});

test('the lane is dropped and its rot taken back once its nest falls', () => {
  nightmare(1000);
  runSim(8, () => !!horde()?.lane);
  const l = horde()?.lane;
  expect(l).toBeTruthy();
  if (!l) return;
  runSim(10);
  const src = l.src;
  const far = { x: l.x, z: l.z };
  bDestroy(BLD[src] as Building);
  runSim(2);
  expect(horde()?.lane?.src ?? -1).not.toBe(src);
  if (!horde()?.lane) expect(holds(terrData, cellIdx(far.x, far.z), H)).toBe(false);
});

test('a wave start buys troops at the nests with essence above what is kept; they come out of the nest doors', () => {
  nightmare(300);
  const q0 = G.spawnQ.length;
  nestTroops(1);
  const bought = G.spawnQ.slice(q0);
  expect(bought.length).toBeGreaterThan(0);
  expect(bought.every((q) => q.at !== undefined && BLD[q.at as number]?.f === H)).toBe(true);
  expect(wallet(H).essence).toBeGreaterThanOrEqual(TROOPS.keep);
  expect(wallet(H).essence).toBeLessThan(TROOPS.keep + Math.max(...TROOPS.cost));
  newGame(1, 3, DEFAULT_MAP, { ...DEFAULT_RULES, horde: 'off' });
  wallet(H).essence = 300;
  nestTroops(1);
  expect(G.spawnQ.length).toBe(0);
});

test('a game saved while a lane grows goes on exactly like the uninterrupted one', () => {
  nightmare(1000, 5);
  runSim(8, () => !!horde()?.lane);
  runSim(4);
  const save: Save = saveGame();
  const saved = stateHash();
  runSim(20);
  const end = stateHash();
  newGame(1, 9);
  loadGame(save);
  expect(stateHash()).toBe(saved);
  runSim(20);
  expect(stateHash()).toBe(end);
});

test('against a massed army it remembers, the nest nearest the player grows bone spikes between waves', () => {
  nightmare(400);
  const h = horde();
  if (!h) throw Error('no horde');
  const d = (b: Building): number => Math.hypot(b.x - CAMP.x, b.z - CAMP.z);
  const front = nests()
    .filter((b) => b.done)
    .sort((a, b) => d(a) - d(b))[0] as Building;
  runSim(8);
  expect(mine('spike')).toHaveLength(0);
  h.army.fill(RAISE.brace);
  runSim(8);
  const spikes = mine('spike');
  expect(spikes.length).toBeGreaterThan(0);
  for (const s of spikes) expect(Math.hypot(s.x - front.x, s.z - front.z)).toBeLessThan(front.def.terr + 3);
});
