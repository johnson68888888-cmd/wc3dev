// Research commands, competing counters, sight, and reserves of the full horde.

import { expect, test } from 'vitest';
import { BLD, type Building, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { HORDE_MUTATE as M } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { TROOPS } from '../data/horde-buildings.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { MUTATIONS as D, MUTATION_KEYS, type MutationKey } from '../data/mutations.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { freeNearFp } from '../dev/test-fixtures.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD } from '../sim/commands.ts';
import { E, EV } from '../sim/events.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { uClear, uSpawn } from '../units/units.ts';
import { vVisible } from '../world/vision.ts';
import { zStatusAdd } from '../zombies/status.ts';
import { spawnFromQueue } from '../zombies/waves.ts';
import { zKill } from '../zombies/zombie-damage.ts';
import { Z, zClear, zIndex, zSpawn } from '../zombies/zombies.ts';
import { think } from './brain.ts';
import { HORDE_BRAIN } from './horde.ts';
import { mutationTake, nestGrowth, refreshMutations, spikeShots } from './horde-economy.ts';
import { mutationStep, poolJob } from './horde-research.ts';
import { horde } from './horde-state.ts';
import { raid } from './horde-troops.ts';

const H = FACTION.horde;
const fund = () => wallet(H);
function setup(diff = 2.2): Building {
  newGame(diff, 3, DEFAULT_MAP, { ...DEFAULT_RULES, horde: 'full' });
  zClear();
  uClear();
  G.nextWave = G.time + 1;
  fund().essence = 1000;
  return placeBuilding('pool', 30, 30, true);
}
const start = (b: Building, key: MutationKey) => CMD.exec(G, { t: 'horde', op: 'mutate', f: H, pool: b.id, key }) ?? '';

test('only the horde can pay for research in its own grown, living pool', () => {
  const b = setup();
  expect(CMD.exec(G, { t: 'horde', op: 'mutate', pool: b.id, key: 'hide' })).toBeTruthy();
  expect(start(placeBuilding('pool', 20, 20), 'hide')).toBeTruthy();
  expect(start(placeBuilding('pool', 20, 30, true, FACTION.player), 'hide')).toBeTruthy();
  expect(start(placeBuilding('nest', 20, 40, true), 'hide')).toBeTruthy();
  expect(start(b, 'unknown' as MutationKey)).toBeTruthy();
  fund().essence = D.hide.essence - 1;
  expect(start(b, 'hide')).toBe('noRes');
  expect(poolJob(b.id)).toBeUndefined();
  fund().essence++;
  expect(start(b, 'hide')).toBe('');
  expect(fund().essence).toBe(0);
  expect(CMD.log).toHaveLength(0);
});

test('a pool works on one job, distinct jobs run in parallel, a lost pool forfeits only its own cost and job', () => {
  const a = setup();
  const b = placeBuilding('pool', 20, 20, true);
  const before = fund().essence;
  expect(start(a, 'hide')).toBe('');
  expect(start(a, 'siege')).toBeTruthy();
  expect(start(b, 'hide')).toBeTruthy();
  expect(start(b, 'siege')).toBe('');
  bDestroy(a);
  expect(poolJob(a.id)).toBeUndefined();
  expect(poolJob(b.id)?.key).toBe('siege');
  expect(fund().essence).toBe(before - D.hide.essence - D.siege.essence);
  G.time = D.siege.time;
  mutationStep(1 / SIM_HZ);
  expect(horde()?.mutations).toEqual(['siege']);
  expect(start(b, 'hide')).toBe('');
});

test.each(MUTATION_KEYS)('%s finishes on time, announces once, survives all pools and cannot be repeated', (key) => {
  const b = setup();
  expect(start(b, key)).toBe('');
  const dt = 1 / SIM_HZ;
  G.time = D[key].time - dt;
  EV.clear();
  mutationStep(dt);
  expect(horde()?.mutations).toEqual([]);
  expect(poolJob(b.id)?.key).toBe(key);
  G.time += dt;
  mutationStep(dt);
  mutationStep(dt);
  expect(EV.n).toBe(1);
  expect(EV.kind[0]).toBe(E.mutated);
  expect(EV.id[0]).toBe(MUTATION_KEYS.indexOf(key));
  expect(start(b, key)).toBeTruthy();
  bDestroy(b);
  expect(horde()?.mutations).toEqual([key]);
  const other = key === 'hide' ? 'siege' : 'hide';
  expect(start(b, other)).toBeTruthy();
  const replacement = placeBuilding('pool', 20, 20, true);
  expect(start(replacement, key)).toBeTruthy();
  expect(start(replacement, other)).toBe('');
});

test('the hash distinguishes research, remaining time and permanent upgrades at equal wealth', () => {
  const b = setup();
  const before = stateHash();
  expect(start(b, 'hide')).toBe('');
  fund().essence += D.hide.essence;
  const running = stateHash();
  expect(running).not.toBe(before);
  const job = poolJob(b.id);
  if (!job) throw Error('missing job');
  job.end++;
  expect(stateHash()).not.toBe(running);
  job.end = G.time;
  mutationStep(1 / SIM_HZ);
  expect(stateHash()).not.toBe(before);
});

function decide(): MutationKey | undefined {
  zIndex();
  expect(HORDE_BRAIN.sense()).toBe(true);
  think(HORDE_BRAIN);
  return horde()?.research[0]?.key;
}

test('archers in sight outweigh the few walls, unseen archers and neutral observers reveal nothing', () => {
  setup();
  for (let k = 0; k < M.army; k++) uSpawn('ranger', 8, 8);
  const i = zSpawn(ZTYPE.walker, 8, 8);
  Z.f[i] = FACTION.neutral;
  expect(decide()).toBeUndefined();
  placeBuilding('wall', 10, 10, true);
  Z.f[i] = H;
  expect(decide()).toBe('hide');
  expect(CMD.log).toHaveLength(0);
});

test('known arrow towers favor hide and mass walls favor siege, including under fair sight', () => {
  setup();
  for (let k = 0; k < M.defenses; k++) placeBuilding('tower', ...freeNearFp('tower', 10, 10), true);
  zSpawn(ZTYPE.walker, 10, 10);
  expect(decide()).toBe('hide');
  setup(1.5);
  for (let k = 0; k < M.defenses; k++) placeBuilding('swall', 8, k, true);
  expect(decide()).toBeUndefined();
  zSpawn(ZTYPE.walker, 8, 5);
  for (let k = 0; k < M.sample; k++) uSpawn('ranger', 7, 5);
  expect(decide()).toBe('siege');
});

test('a lone arrow battery picks hide, but adding a long wall changes the first choice to siege', () => {
  for (const walls of [0, M.defenses]) {
    setup();
    for (let k = 0; k < M.sample; k++) placeBuilding('tower', ...freeNearFp('tower', 10, 10), true);
    for (let k = 0; k < walls; k++) placeBuilding('wall', -10, k, true);
    zSpawn(ZTYPE.walker, 1, 7);
    expect(decide()).toBe(walls ? 'siege' : 'hide');
  }
});

test('fire sources favor fireproof, a large melee army favors infection', () => {
  for (const key of ['brazier', 'oil'] as const) {
    setup();
    placeBuilding(key, 12, 12, true);
    zSpawn(ZTYPE.walker, 12, 12);
    expect(decide()).toBe('fireproof');
  }
  for (const key of ['firebearer', 'caldera'] as const) {
    setup();
    uSpawn(key, 10, 10);
    G.hero.skills.flare = 1;
    zSpawn(ZTYPE.walker, 10, 10);
    expect(decide()).toBe('fireproof');
  }
  setup();
  for (let k = 0; k < M.army; k++) uSpawn('guardsman', 10, 10);
  placeBuilding('wall', 10, 6, true);
  zSpawn(ZTYPE.walker, 10, 10);
  expect(decide()).toBe('infection');
});

test('the reserve holds even when expansion opens a lane during this think', () => {
  setup();
  placeBuilding('swall', 8, 8, true);
  zSpawn(ZTYPE.walker, 8, 8);
  fund().essence = TROOPS.keep + D.siege.essence - 1;
  expect(decide()).toBeUndefined();
  fund().essence++;
  G.nextWave = 1e9;
  expect(decide()).toBeUndefined();
  expect(horde()?.lane).toBeTruthy();
  fund().essence += BDEF.nest.essence;
  expect(decide()).toBe('siege');
  expect(fund().essence).toBe(TROOPS.keep + BDEF.nest.essence);
});

test.each([
  [2.2, 4],
  [2.5, 5],
])('difficulty %s counts pending research against the %i slots', (diff, cap) => {
  const pool = setup(diff);
  const h = horde();
  if (!h) throw Error();
  h.mutations = MUTATION_KEYS.slice(0, cap - 1);
  expect(start(pool, 'hatch')).toBe('');
  expect(start(placeBuilding('pool', 20, 20, true), 'coldbone')).toBeTruthy();
  bDestroy(pool);
  expect(start(placeBuilding('pool', 15, 15, true), 'coldbone')).toBe('');
});

test.each(['lichking', 'priest', 'guardsman'] as const)('visible %s favors the matching defense', (unit) => {
  setup();
  for (let j = 0; j < 3; j++) uSpawn(unit, 8, 8);
  zSpawn(ZTYPE.walker, 8, 8);
  expect(decide()).toBe(unit === 'guardsman' ? 'rotblood' : 'coldbone');
});

test('cold bone, rot blood and giant nests are scoped to the horde', () => {
  setup();
  const h = horde();
  if (!h) throw Error();
  h.mutations = ['coldbone', 'rotblood', 'giantnest'];
  refreshMutations();
  const i = zSpawn(ZTYPE.walker, 10, 10);
  zStatusAdd(i, 'slow', 6);
  expect(Z.slow[i]).toBe(3);
  expect(mutationTake(H, 'normal', false)).toBe(0.8);
  expect(mutationTake(H, 'magic', false)).toBe(0.75);
  expect(mutationTake(FACTION.neutral, 'magic', false)).toBe(1);
  expect(nestGrowth()).toBe(1.5);
  expect(spikeShots('spike')).toBe(2);
  expect(spikeShots('tower')).toBe(1);
});

test.each([ZRANK.leader, ZRANK.champion])('nest hatchling %i reserves its slot and only pays gold', (rank) => {
  setup();
  const h = horde();
  if (!h) throw Error();
  h.mutations = ['hatch'];
  const nest = BLD.find((b) => b.alive && b.done && b.def.key === 'nest') ?? placeBuilding('nest', 25, 25, true);
  G.wave = 2 + ((nest.id + (rank === ZRANK.leader ? 0 : 1)) % 2);
  G.spawnQ.length = 0;
  fund().essence = D.hatch.cost;
  raid(0);
  expect(fund().essence).toBe(0);
  expect(G.spawnQ[0]).toMatchObject({ elite: rank, at: nest.id });
  fund().essence = D.hatch.cost;
  raid(0);
  const owned = () => G.spawnQ.filter((q) => q.at === nest.id && q.elite === rank);
  expect(owned()).toHaveLength(1);
  spawnFromQueue();
  expect(Z.rank[0]).toBe(rank);
  expect(Z.camp[0]).toBe(0);
  fund().essence = D.hatch.cost;
  raid(0);
  expect(owned()).toHaveLength(0);
  const gold = wallet(HUMAN).gold;
  const xp = G.hero.xp;
  const gear = G.loot.drops.length;
  zKill(0);
  expect(wallet(HUMAN).gold).toBeGreaterThan(gold);
  expect(G.loot.drops).toHaveLength(gear);
  expect(G.hero.xp).toBe(xp);
  fund().essence = D.hatch.cost;
  raid(0);
  expect(owned()).toHaveLength(1);
});

test('only a visible research start emits one warning', () => {
  const pool = setup();
  vVisible.fill(0);
  EV.clear();
  expect(start(pool, 'hide')).toBe('');
  expect(EV.n).toBe(0);
  const second = placeBuilding('pool', 15, 15, true);
  vVisible.fill(1);
  EV.clear();
  expect(start(second, 'coldbone')).toBe('');
  expect(start(second, 'rotblood')).toBeTruthy();
  expect(EV.n).toBe(1);
  expect(EV.kind[0]).toBe(E.mutationStart);
  expect(MUTATION_KEYS[EV.id[0]]).toBe('coldbone');
});

test('late nests choose a giant nest without surplus and hatch when they can pay for both', () => {
  setup();
  G.wave = 8;
  fund().essence = TROOPS.keep + D.giantnest.essence;
  expect(decide()).toBe('giantnest');
  setup();
  G.wave = 1;
  expect(decide()).toBe('hatch');
});
