// Real colony production. Destruction and liquidity tests branch from ordinary running orders.

import { expect, test } from 'vitest';
import { BLD, bDamage, bDestroy } from '../buildings/buildings.ts';
import { inspectable } from '../buildings/scout.ts';
import { DIFFICULTIES, HELL } from '../data/game.ts';
import { BRANCHES } from '../data/horde-industry.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { industryProgress } from '../hud/horde-progress.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { replayGame } from '../sim/sim.ts';
import { SOL } from '../units/units.ts';
import { findRecommendedBase } from '../world/found-base.ts';
import { zDamage } from '../zombies/zombie-damage.ts';
import { zRowOf } from '../zombies/zombies.ts';
import { workCheck, worksAt } from './horde-orders.ts';
import { HORDE_F as H, horde } from './horde-state.ts';

const site = (key: string) => BLD.find((b) => b.alive && b.f === H && b.def.key === key);
const rules = {
  ...DEFAULT_RULES,
  firstWave: 300,
  waveGap: 210,
  startGold: 2500,
  incomeMul: 3,
  buildSpeed: 2,
  zombieHp: 0.5,
};
test.each(MAP_PRESETS)(
  'all five automatic economies break ground on $id',
  ({ map }) => {
    for (const { v } of DIFFICULTIES) {
      newGame(v, map.seed, map);
      if (!G.founded) {
        const [x, z] = findRecommendedBase();
        expect(command({ t: 'foundBase', x, z })).toBe('');
      }
      expect(site('hive')).toBeDefined();
      expect(
        runSim(70, () => !!site('R01')),
        String(v),
      ).toBe(true);
    }
  },
  90000,
);
test('without kills technology is paid, saved and replayed. Losing the lab interrupts it', () => {
  newGame(HELL.v, 3, DEFAULT_MAP, rules);
  const job = () => horde()?.industry.jobs.find((o) => o.product === 'armour' || o.product === 'blood');
  expect(runSim(270, () => !!job())).toBe(true);
  const o = job();
  if (!o) throw Error('no technology');
  expect(G.wave).toBe(0);
  const snap = saveGame();
  const hash = stateHash();
  const steps = G.step;
  const log = [...CMD.log];
  const b = BLD[o.site];
  expect(inspectable(b)).toBe(false);
  expect(industryProgress(b)).toBeUndefined();
  bDamage(b, 1e6, 'siege');
  expect(worksAt(o.site)).toBeUndefined();
  runSim(42);
  expect(horde()?.industry.tech).not.toContain(o.product);
  loadGame(snap);
  expect(stateHash()).toBe(hash);
  runSim(42);
  expect(horde()?.industry.tech).toContain(o.product);
  const after = stateHash();
  replayGame(HELL.v, 3, log, steps, DEFAULT_MAP, rules);
  expect(stateHash()).toBe(hash);
  runSim(42);
  expect(stateHash()).toBe(after);
}, 90000);
test('a destroyed farm reduces income immediately and the director pays to replace it', () => {
  newGame(1, 3, DEFAULT_MAP, rules);
  expect(runSim(100, () => !!site('R01')?.done)).toBe(true);
  const farm = site('R01');
  if (!farm) throw Error('no farm');
  runSim(1);
  const before = G.income[H].essence;
  bDamage(farm, 1e6, 'siege');
  runSim(1);
  expect(G.income[H].essence).toBeLessThan(before);
  expect(runSim(120, () => !!site('R01')?.done)).toBe(true);
  expect(site('R01')?.id).not.toBe(farm.id);
});
test('breaking a temple or breaching the hive cancels incubation. A deployed boss survives both', () => {
  newGame(HELL.v, 5, DEFAULT_MAP, DEFAULT_RULES);
  command({ t: 'deputy', level: 4, on: true });
  const current = () => horde()?.industry.jobs.find((o) => o.product.startsWith('F'));
  expect(runSim(900, () => !!current())).toBe(true);
  const o = current();
  if (!o) throw Error('no incubation');
  const j = BRANCHES.findIndex((b) => b.temple === o.product);
  const snapshot = saveGame();
  bDamage(BLD[o.site], 1e6, 'siege');
  expect(current()).toBeUndefined();
  expect(horde()?.industry.live[j]).toBe(0);
  loadGame(snapshot);
  const hive = site('hive');
  if (!hive) throw Error('no hive');
  bDestroy(hive);
  expect(G.wave).toBe(12);
  expect(current()).toBeUndefined();
  expect(horde()?.industry.live[j]).toBe(0);
  loadGame(snapshot);
  // Count a deployment only after the unit has made it through a crowded exit.
  expect(runSim(180, () => !!horde()?.industry.live[j])).toBe(true);
  const id = horde()?.industry.live[j] ?? 0;
  const temple = BLD[o.site];
  expect(workCheck(temple.id, o.product)).not.toBe('');
  const developed = saveGame();
  bDestroy(temple);
  const base = site('hive');
  if (!base) throw Error('no main base');
  bDestroy(base);
  expect(zRowOf(id, -1)).toBeGreaterThanOrEqual(0);
  expect(horde()?.industry.live[j]).toBe(id);
  loadGame(developed);
  const row = zRowOf(id, -1);
  zDamage(row, 1e8, 'normal');
  runSim(1);
  expect(horde()?.industry.live[j]).toBe(0);
  expect(horde()?.industry.until[j]).toBeGreaterThan(G.time + 145);
  expect(workCheck(o.site, o.product)).not.toBe('');
}, 90000);
test('an empty wallet cannot commission a free specialist', () => {
  newGame(1, 3, DEFAULT_MAP, rules);
  expect(runSim(200, () => !!site('S01')?.done)).toBe(true);
  const b = site('S01');
  if (!b) throw Error('no workshop');
  wallet(H).essence = 0;
  expect(workCheck(b.id, 'S01')).not.toBe('');
  expect(worksAt(b.id)).toBeUndefined();
});

test('a surviving hauler reconnects to the rebuilt mine without duplicating its load', () => {
  newGame(HELL.v, 5, DEFAULT_MAP, rules);
  command({ t: 'deputy', level: 4, on: true });
  const hauler = () => horde()?.industry.helpers.find((a) => a.job === 'H02');
  expect(runSim(700, () => !!hauler())).toBe(true);
  const a = hauler();
  if (!a) throw Error('no hauler');
  const old = a.home;
  a.loaded = true;
  bDamage(BLD[old], 1e6, 'siege');
  expect(runSim(15, () => !a.loaded)).toBe(true);
  expect(runSim(180, () => a.home !== old)).toBe(true);
  expect(hauler()?.id).toBe(a.id);
  expect(site('R02')?.id).toBe(a.home);
}, 90000);

test('trained soldiers raid a working farm through a normal attack order', () => {
  newGame(1, 3, { ...DEFAULT_MAP, fog: 'off' }, { ...rules, startRangers: 8 });
  command({ t: 'deputy', level: 4, on: true });
  // Intercept the first real farm before the autonomous raiders finish their attack.
  runSim(205, () => !!site('R01')?.done && G.time >= 90);
  command({ t: 'deputy', level: 4, on: false });
  const farm = site('R01');
  if (!farm?.done) throw Error('no farm');
  const ids = SOL.filter((u) => u.f === HUMAN && u.alive).map((u) => u.id);
  const before = G.income[H].essence;
  expect(command({ t: 'attackBuilding', id: farm.id, ids })).toBe('');
  expect(
    runSim(180, () => !farm.alive),
    String([farm.hp, ids.length]),
  ).toBe(true);
  runSim(1);
  expect(G.income[H].essence).toBeLessThan(before);
}, 90000);
