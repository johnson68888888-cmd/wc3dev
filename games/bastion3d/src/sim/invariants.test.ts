// Long seeded games under random commands (rejections allowed); the state must stay consistent all the way.
import { rng } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { BLD, type Building, placeBuilding } from '../buildings/buildings.ts';
import { BUILD_ORDER } from '../data/buildings.ts';
import { HERO, HERO_TOTAL_SLOTS } from '../data/hero.ts';
import { IDEF, ITEM_CD_GROUPS, SHOP_ORDER } from '../data/items.ts';
import { SKILL, SKILL_KEYS, TALENTS } from '../data/skills.ts';
import { UDEF } from '../data/units.ts';
import { findSpot } from '../dev/test-fixtures.ts';
import { slotFits } from '../gear/pickup.ts';
import { stackOf } from '../heroes/hero.ts';
import { skillPoints } from '../heroes/hero-skills.ts';
import { SOL, UNIT_KEYS } from '../units/units.ts';
import { CELL, gBld, gBlock, HALF, NN } from '../world/grid.ts';
import { Z, ZS, ZSTATE } from '../zombies/zombies.ts';
import { type Cmd, command } from './commands.ts';
import { EV } from './events.ts';
import { HUMAN } from './faction.ts';
import { newGame } from './game.ts';
import { G, wallet } from './game-state.ts';
import type { BuildingId, ZombieId } from './ids.ts';
import { SIM_HZ, simStep } from './sim.ts';

type Rnd = () => number;
const pick = <T>(r: Rnd, list: readonly T[]): T => list[Math.floor(r() * list.length)];
const near = (r: Rnd, d: number): number => (r() * 2 - 1) * d;

/** Some command a player could send now: mostly building near the camp, sometimes anything else. */
function randomCmd(r: Rnd): Cmd {
  const live = BLD.filter((b) => b.alive);
  const b = live.length ? pick(r, live) : null;
  const u = r();
  if (u < 0.45) return { t: 'build', key: pick(r, BUILD_ORDER), x: near(r, 20), z: near(r, 20) };
  if (u < 0.6) return unitCmd(r);
  if (u < 0.7 && b) return { t: 'train', id: b.id, unit: pick(r, UNIT_KEYS) };
  if (u < 0.78 && b) return { t: 'upgrade', id: b.id };
  if (u < 0.86 && b) return { t: 'repair', ids: [b.id] };
  if (u < 0.9 && b) return { t: 'rally', id: b.id, x: near(r, 30), z: near(r, 30) };
  if (u < 0.93 && b && b.def.key !== 'cc') return { t: 'demolish', id: b.id };
  if (u < 0.97) return itemCmd(r);
  if (u < 0.995) return { t: 'demolish', id: 9999 as BuildingId };
  return { t: 'callWave' };
}

/** A WC3 order for some soldiers: to a point, stop / hold, into / out of a building, or attack a zombie; Shift-queued
 *  now and then. */
function unitCmd(r: Rnd): Cmd {
  const ids = SOL.filter((s) => s.alive && r() < 0.5).map((s) => s.id);
  const v = r();
  const q = r() < 0.3 ? { queued: true as const } : {};
  if (v < 0.6) {
    const kind = pick(r, ['move', 'attack', 'patrol'] as const);
    return { t: 'order', kind, ids, x: near(r, 40), z: near(r, 40), ...q };
  }
  if (v < 0.8) return { t: 'halt', kind: pick(r, ['stop', 'hold'] as const), ids };
  const b = BLD.length ? pick(r, BLD) : null;
  if (v < 0.86 && b) return { t: 'garrison', ids, id: b.id };
  if (v < 0.9 && b) return { t: 'unload', id: b.id };
  return { t: 'attack', ids, zid: (Z.n ? Z.id[Math.floor(r() * Z.n)] : 1) as ZombieId, ...q };
}

/** An inventory or skill command, with a slot or tier out of range now and then. */
function itemCmd(r: Rnd): Cmd {
  const slot = (): number => Math.floor(r() * (HERO_TOTAL_SLOTS + 2)) - 1;
  const v = r();
  if (v < 0.25) return { t: 'buy', item: pick(r, SHOP_ORDER) };
  if (v < 0.35) return { t: 'use', slot: slot() };
  if (v < 0.45) return { t: 'moveItem', from: slot(), to: slot() };
  if (v < 0.5) return { t: 'sell', slot: slot() };
  if (v < 0.55) return { t: 'dropItem', slot: slot() };
  if (v < 0.6) return { t: pick(r, ['salvage', 'gearUp', 'reroll', 'socket', 'purify'] as const), slot: slot() };
  if (v < 0.7) return { t: 'learn', skill: pick(r, SKILL_KEYS) };
  if (v < 0.75) return { t: 'autocast', skill: pick(r, SKILL_KEYS) };
  if (v < 0.8) return { t: 'talent', tier: Math.floor(r() * (TALENTS.length + 1)), pick: Math.floor(r() * 3) };
  return { t: 'cast', skill: pick(r, SKILL_KEYS), x: G.hero.x + near(r, 30), z: G.hero.z + near(r, 30) };
}

// each check pushes what it finds wrong to `bad`, so one assertion per check shows every violation (and per-entity
// expect calls do not dominate the run)
function checkZombie(i: number, bad: string[]): void {
  if (!Number.isFinite(Z.x[i]) || !Number.isFinite(Z.z[i])) bad.push(`zombie ${i} position`);
  if (Math.abs(Z.x[i]) > HALF + 40 || Math.abs(Z.z[i]) > HALF + 40) bad.push(`zombie ${i} off the map`);
  if (Z.hp[i] > Z.mhp[i]) bad.push(`zombie ${i} hp ${Z.hp[i]} > ${Z.mhp[i]}`);
  if (Z.state[i] !== ZSTATE.dying && Z.hp[i] <= 0) bad.push(`living zombie ${i} hp ${Z.hp[i]}`);
}

function checkZombies(bad: string[]): void {
  const ids = new Set<number>();
  let live = 0;
  for (let i = 0; i < Z.n; i++) {
    checkZombie(i, bad);
    if (Z.state[i] !== ZSTATE.dying) live++;
    ids.add(Z.id[i]);
  }
  if (ids.size !== Z.n) bad.push(`${Z.n - ids.size} duplicate zombie ids`);
  // ZS is counted in zUpdate; only projectiles act after it, and they only kill
  if (live > ZS.live) bad.push(`${live} living, ZS.live ${ZS.live}`);
  if (ZS.active + ZS.dormant !== ZS.live) bad.push(`active ${ZS.active} + dormant ${ZS.dormant} != ${ZS.live}`);
  const byType = ZS.byType.reduce((a, b) => a + b, 0);
  if (byType !== ZS.live) bad.push(`byType sum ${byType} != ${ZS.live}`);
}

/** A building holds at most its slots, none once fallen (garrisonStep releases them the step it falls). */
function checkGarrison(b: Building, bad: string[]): void {
  if (b.garN < 0 || b.garN > (b.alive ? (b.def.garrison ?? 0) : 0)) bad.push(`${b.def.key} ${b.id} holds ${b.garN}`);
}

function checkBuildings(bad: string[]): void {
  for (const b of BLD) {
    checkGarrison(b, bad);
    if (!b.alive) continue;
    if (b.hp <= 0 || b.hp > b.mhp) bad.push(`${b.def.key} ${b.id} hp ${b.hp}/${b.mhp}`);
    for (const c of b.cells) if (gBld[c] !== b.id) bad.push(`${b.def.key} ${b.id} lost cell ${c} to ${gBld[c]}`);
  }
}

function checkGrid(bad: string[]): void {
  for (let c = 0; c < NN; c++) {
    if (gBld[c] < 0) continue;
    const b = BLD[gBld[c]];
    const heap = gBlock[c] === CELL.rubble;
    if (heap ? !b || b.alive || b.rubble <= 0 : !b?.alive) bad.push(`cell ${c} points at dead building ${gBld[c]}`);
    if (gBlock[c] !== (heap ? CELL.rubble : CELL.building))
      bad.push(`cell ${c} of building ${gBld[c]} is ${gBlock[c]}`);
  }
}

function checkSoldiersAndStock(bad: string[]): void {
  for (const s of SOL) {
    if (!s.alive) continue;
    if (!Number.isFinite(s.x) || !Number.isFinite(s.z)) bad.push(`soldier ${s.id} position`);
    if (s.hp <= 0) bad.push(`living soldier ${s.id} hp ${s.hp}`);
  }
  if (wallet(HUMAN).gold < 0 || wallet(HUMAN).wood < 0) bad.push(`stock ${wallet(HUMAN).gold} / ${wallet(HUMAN).wood}`);
  if (SOL.filter((s) => s.alive && s.def.hero).length > 1) bad.push('more than one hero');
  checkHero(bad);
}

function checkHero(bad: string[]): void {
  const h = G.hero;
  if (h.items.length !== HERO_TOTAL_SLOTS) bad.push(`inventory of ${h.items.length} slots`);
  if (h.level < 1 || h.level > HERO.maxLevel) bad.push(`hero level ${h.level}`);
  if (skillPoints() < 0) bad.push(`skill points ${skillPoints()}`);
  for (const k of SKILL_KEYS) if (h.skills[k] > SKILL[k].learnAt.length) bad.push(`${k} level ${h.skills[k]}`);
  h.items.forEach((it, s) => {
    if (!slotFits(it, s)) bad.push(`slot ${s} holds what does not belong there`);
    const n = h.counts[s];
    const ok = typeof it === 'string' ? Number.isInteger(n) && n >= 1 && n <= stackOf(it) : n === 0;
    if (!ok) bad.push(`slot ${s} holds ${n} of ${typeof it === 'string' ? it : 'gear / nothing'}`);
  });
  const cdMax = Math.max(...Object.values(IDEF).map((d) => d.cd ?? 0));
  for (const k of ITEM_CD_GROUPS) if (!(h.itemCd[k] >= 0 && h.itemCd[k] <= cdMax)) bad.push(`item cd ${k}`);
  for (const d of G.loot.drops) if (!Number.isFinite(d.x + d.z)) bad.push(`drop ${d.id} position`);
}

/** Plays up to `minutes` of game time, a random command every half second, checking every 2 s. */
function playRandom(seed: number, diff: number, minutes: number): void {
  newGame(diff, seed);
  // an altar from the start, so the hero fights, falls and trades under the random commands
  const altar = placeBuilding('altar', ...findSpot('altar'), true);
  wallet(HUMAN).gold += UDEF.hero.gold;
  wallet(HUMAN).wood += UDEF.hero.wood;
  expect(command({ t: 'train', id: altar.id, unit: 'hero' })).toBe('');
  const r = rng(seed * 7 + 1);
  const steps = minutes * 60 * SIM_HZ;
  const bad: string[] = [];
  for (let i = 0; i < steps && !G.over; i++) {
    if (i % (SIM_HZ / 2) === 0) command(randomCmd(r));
    simStep(1 / SIM_HZ);
    EV.clear();
    if (i % (SIM_HZ * 2) !== 0) continue;
    checkZombies(bad);
    checkBuildings(bad);
    checkGrid(bad);
    checkSoldiersAndStock(bad);
    expect(bad, `step ${i}`).toEqual([]);
  }
  expect(BLD.length, 'the random player built something').toBeGreaterThan(10);
}

test('random commands keep the state consistent (easy, up to 8 minutes)', () => {
  playRandom(5, 0.6, 8);
}, 60_000);

test('random commands keep the state consistent (nightmare, up to 8 minutes)', () => {
  playRandom(6, 2.2, 8);
}, 60_000);
