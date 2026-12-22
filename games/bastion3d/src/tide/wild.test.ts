// The sunken court's guards and landmarks on a real map: asleep, woken, fighting, home again, saved, and what they
// keep.
import { hypot } from '@wc3dev/core';
import { beforeEach, expect, test } from 'vitest';
import {
  COURT_POSTS,
  COURT_RANK,
  COURT_STATS,
  type CourtId,
  type CourtSite,
  EMPRESS_RAGE,
} from '../data/court-wild.ts';
import { FRONTS } from '../data/fronts.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import { TIDE } from '../data/tide.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { steleShare } from '../scenario/stele.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SOL, type Soldier, uSpawn } from '../units/units.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { shoveZombie, zDamage } from '../zombies/zombie-damage.ts';
import { Z, ZSTATE, zIndex, zRowOf } from '../zombies/zombies.ts';
import { TIDES } from './court.ts';
import { wildOf } from './wild.ts';

const harbour = MAP_PRESETS.find((p) => p.id === 'harbor_bastion');
beforeEach(() => {
  newGame(1, 1, harbour?.map);
  foundBaseAt(CAMP.x, CAMP.z, false);
  zIndex();
});
const rowOf = (id: CourtId): number => {
  const m = TIDES.members.find((q) => q.id === id);
  return m ? zRowOf(m.proxy, -1) : -1;
};
const siteOf = (key: CourtSite): number => LAYER.doc?.sites.findIndex((s) => s.appearance === key) ?? -1;
/** A soldier who cannot fall, `far` metres before the guard's door. */
function bait(i: number, far: number): Soldier {
  const s = uSpawn('guardsman', Z.x[i], Z.z[i] + far, HUMAN);
  s.hp = 1e6;
  s.def = { ...s.def, hp: 1e6, dmg: 0, spd: 0 };
  return s;
}
const hurtBy = (s: Soldier): number => 1e6 - s.hp;

test('the harbour keeps five landmarks with their guards asleep at the door', () => {
  for (const [key, post] of Object.entries(COURT_POSTS)) {
    const k = siteOf(key as CourtSite);
    expect(k, key).toBeGreaterThanOrEqual(0);
    const camp = G.camps.find((c) => c.court === key);
    expect(camp?.left, key).toBe(post.crew.length);
    const p = LAYER.sites[k];
    expect(hypot((camp?.x ?? 0) - p.x, (camp?.z ?? 0) - p.z), key).toBeLessThan(post.out + 6);
  }
  expect(TIDES.members).toHaveLength(7);
  for (const m of TIDES.members) {
    const i = zRowOf(m.proxy, -1);
    expect(Z.state[i]).toBe(ZSTATE.dormant);
    expect(Z.hp[i]).toBe(COURT_STATS[m.id].hp);
    expect(Z.rank[i]).toBe(COURT_RANK[m.id]);
  }
});

test('every guard wakes for a soldier and strikes him by its own rules', () => {
  for (const id of ['QE', 'T1', 'PB', 'HB', 'C2', 'JA'] as const) {
    const i = rowOf(id);
    const guard = Z.id[i];
    const s = bait(i, 5);
    zDamage(i, 1, 'normal');
    runSim(12);
    expect(hurtBy(s), id).toBeGreaterThan(30);
    expect(zRowOf(guard, -1), id).toBeGreaterThanOrEqual(0);
    s.hp = 0;
    s.alive = false;
  }
});

test('a guard left alone walks home and heals', () => {
  const i = rowOf('C2');
  const id = Z.id[i];
  const [x, z] = [Z.x[i], Z.z[i]];
  const s = bait(i, 6);
  zDamage(i, 400, 'normal');
  runSim(4);
  expect(Z.hp[zRowOf(id, -1)]).toBeLessThan(COURT_STATS.C2.hp);
  SOL.splice(SOL.indexOf(s), 1);
  runSim(45);
  const r = zRowOf(id, -1);
  expect(hypot(Z.x[r] - x, Z.z[r] - z)).toBeLessThan(5);
  expect(Z.hp[r]).toBe(COURT_STATS.C2.hp);
});

test('the wild empress calls the leviathan only when hard pressed', () => {
  const i = rowOf('QE');
  const id = Z.id[i];
  bait(i, 9);
  zDamage(i, 1, 'normal');
  let called = false;
  const watch = (sec: number) => {
    for (let t = 0; t < sec; t += 0.5) {
      runSim(0.5);
      called ||= TIDES.casts.some((c) => c.kind === 'depths');
    }
  };
  watch(30);
  expect(called).toBe(false);
  Z.hp[zRowOf(id, -1)] = COURT_STATS.QE.hp * (EMPRESS_RAGE - 0.05);
  watch(40);
  expect(called).toBe(true);
});

test('her veil takes blows meant for the row, and the iron guard stands firm', () => {
  const q = rowOf('QE');
  const m = wildOf(q);
  if (!m) throw Error('no empress');
  m.veil = 500;
  zDamage(q, 100, 'normal');
  expect(Z.hp[q]).toBe(COURT_STATS.QE.hp);
  expect(m.veil).toBeLessThan(500);
  const t = rowOf('T1');
  bait(t, 2);
  zDamage(t, 1, 'normal');
  runSim(TIDE.ballast.after + 2);
  const x = Z.x[t];
  shoveZombie(t, 1, 0, 4);
  runSim(0.3);
  expect(Math.abs(Z.x[t] - x)).toBeLessThan(0.4);
});

test('landmarks pay once their guards are down: the vault once, the stele while held, the palace never', () => {
  const vault = siteOf('court-vault');
  const near = (k: number) => uSpawn('guardsman', LAYER.sites[k].x, LAYER.sites[k].z + 5.5, HUMAN);
  for (const key of ['court-vault', 'court-stele', 'court-palace'] as const) near(siteOf(key));
  expect(G.scn.own[vault]).toBeFalsy();
  for (const m of [...TIDES.members]) zDamage(zRowOf(m.proxy, -1), 1e6, 'normal');
  const before = steleShare();
  for (let t = 0; t < 40; t++) {
    runSim(0.5);
  }
  expect(G.scn.own[vault]).toBeTruthy();
  expect(LAYER.doc?.sites[vault].gold).toBe(300);
  expect(G.scn.own[siteOf('court-palace')]).toBeFalsy();
  expect(before).toBe(1);
  expect(G.scn.own[siteOf('court-stele')]).toBeTruthy();
  expect(steleShare()).toBeCloseTo(0.9);
  // the fallen are forgotten in the end
  expect(TIDES.members).toHaveLength(0);
});

test('a fight with the court goes on unchanged after loading', () => {
  const i = rowOf('QE');
  // plain soldiers: a save keeps no altered ones
  for (let k = 0; k < 14; k++) uSpawn('guardsman', Z.x[i] - 7 + k, Z.z[i] + 8, HUMAN).hp = 4000;
  zDamage(i, 4500, 'normal');
  runSim(6.3);
  expect(TIDES.members.some((m) => m.move) || TIDES.casts.length > 0).toBe(true);
  const save = saveGame();
  runSim(8);
  const told = stateHash();
  loadGame(structuredClone(save));
  runSim(8);
  expect(stateHash()).toBe(told);
});

test('on every start of the harbour the landmarks keep their distance and their guards', () => {
  const map = harbour?.map;
  if (!map) throw Error('no harbour');
  for (const start of FRONTS[map.seed].bases.keys()) {
    newGame(1, 1, { ...map, start, spawn: 'center' });
    const own = Object.keys(COURT_POSTS).map((key) => LAYER.sites[siteOf(key as CourtSite)]);
    for (const [n, a] of own.entries())
      for (const b of own.slice(n + 1)) expect(hypot(a.x - b.x, a.z - b.z), `start ${start}`).toBeGreaterThan(18);
    expect(
      G.camps.filter((c) => c.court && c.left > 0),
      `start ${start}`,
    ).toHaveLength(5);
  }
});
