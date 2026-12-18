// City priorities, money boundaries, level isolation, ownership and fallback after refusal.

import { beforeEach, expect, test } from 'vitest';
import { BLD, bDamage, placeBuilding } from '../buildings/buildings.ts';
import { CITY, DEPUTY, DEPUTY_STYLE, type DeputyStyle, PRIVATE_GOLD } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { WALL_UP } from '../data/upgrades.ts';
import { completeStudy, freshGame, runSim } from '../dev/test-fixtures.ts';
import { stateHash } from '../save/state-hash.ts';
import { CMD, command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { playerDeputy } from './control-state.ts';

beforeEach(() => freshGame(true));
const enable = (style: DeputyStyle = 'balanced') =>
  expect(command({ t: 'deputy', level: 3, on: true, keep: 0, style })).toBe('');
const think = () => runSim(DEPUTY.think);

test('the level, style and independent reserve change the hash and are player commands', () => {
  const hashes = new Set([stateHash()]);
  for (const c of [{ level: 2 }, { level: 3 }, { style: 'army' }, { reserve: PRIVATE_GOLD.at(-1) }] as const) {
    expect(command({ t: 'deputy', ...c })).toBe('');
    expect(CMD.log.at(-1)?.cmd).toEqual({ t: 'deputy', ...c });
    hashes.add(stateHash());
  }
  expect(hashes.size).toBe(5);
  expect(command({ t: 'deputy', reserve: -1 })).toBe('badKeep');
  expect(command({ t: 'deputy', level: 5 as 1 })).toBe('badLevel');
});

test.each([1, 2] as const)('L%i neither develops, recruits, upgrades nor researches', (level) => {
  placeBuilding('barracks', -8, -8, true);
  placeBuilding('tower', 8, 8, true);
  command({ t: 'deputy', on: true, level });
  runSim(20);
  expect(BLD).toHaveLength(3);
  expect(BLD[1].queue).toEqual([]);
  expect(BLD[2].lv).toBe(1);
  expect(SOL.every((s) => !s.alive)).toBe(true);
  expect(G.tech).toEqual({ weapon: 0, armor: 0, fort: 0 });
});

test.each(Object.keys(DEPUTY_STYLE) as DeputyStyle[])('%s opens with its own tower count before barracks', (style) => {
  enable(style);
  expect(runSim(60, () => BLD.some((b) => b.def.key === 'barracks'))).toBe(true);
  expect(BLD.filter((b) => b.def.key === 'tower')).toHaveLength(DEPUTY_STYLE[style].openingTowers);
});

test.each([3, 4] as const)('L%i opens with the altar and finishes three productive mills before defense', (level) => {
  expect(command({ t: 'deputy', level, on: true })).toBe('');
  expect(runSim(65, () => BLD.some((b) => b.def.range || b.def.wall))).toBe(true);
  expect(BLD[1].def.key).toBe('altar');
  expect(BLD.filter((b) => b.def.key === 'saw' && b.done && b.woodRate >= CITY.sawYield).length).toBeGreaterThanOrEqual(
    CITY.saws,
  );
  expect(G.hero.summoned).toBe(level === 4);
});

test('L3 produces income, invests in saws and defenses, researches and recruits without summoning', () => {
  enable();
  runSim(115);
  expect(BLD.some((b) => b.def.key === 'house')).toBe(true);
  expect(BLD.some((b) => b.def.key === 'saw' && b.lv > 1 && b.woodRate > 0)).toBe(true);
  expect(BLD.some((b) => b.def.key === 'tower' && b.lv > 1)).toBe(true);
  expect(BLD.some((b) => b.def.wall)).toBe(true);
  expect(G.tech.weapon).toBeGreaterThan(0);
  expect(SOL.some((s) => s.alive)).toBe(true);
  expect(G.hero.summoned).toBe(false);
  expect(CMD.log).toHaveLength(1);
});

test('L3 builds an altar and waits for a player selection even with the pilot on', () => {
  enable();
  expect(command({ t: 'heroPilot', on: true, choose: true })).toBe('');
  runSim(60);
  const altar = BLD.find((b) => b.def.key === 'altar' && b.done);
  if (!altar) throw Error('no altar');
  expect(G.hero.summoned).toBe(false);
  expect(altar.queue).toEqual([]);
  expect(command({ t: 'train', id: altar.id, unit: 'iron' })).toBe('');
  expect(runSim(10, () => G.hero.summoned)).toBe(true);
  expect(G.hero.kind).toBe('iron');
});

test('in one think L3 places the player plan, repairs before dusk and opens with an altar', () => {
  enable();
  G.nextWave = CITY.prepare;
  const b = BLD[0];
  b.hp = b.mhp * 0.9;
  expect(command({ t: 'blueprint', op: 'add', key: 'house', x: 7, z: 7 })).toBe('');
  const before = BLD.length;
  think();
  expect(BLD.slice(before).map((n) => n.def.key)).toEqual(['house', 'altar']);
  expect(b.rep).toBeGreaterThan(0);
});

test('under attack L3 repairs and raises emergency towers during a wave, leaving plans alone', () => {
  enable();
  const b = placeBuilding('tower', -7, -7, true);
  bDamage(b, 1e6, 'chaos');
  expect(command({ t: 'blueprint', op: 'add', key: 'house', x: 7, z: 7 })).toBe('');
  BLD[0].hp *= 0.5;
  command({ t: 'callWave' });
  runSim(DEPUTY.rebuildDelay + DEPUTY.think);
  expect(playerDeputy().sides).toBeGreaterThan(0);
  expect(BLD[0].hp).toBeGreaterThan(BLD[0].mhp / 2);
  expect(BLD.slice(2).map((b) => b.def.key)).toEqual(Array(DEPUTY_STYLE.balanced.openingTowers).fill('tower'));
  expect(G.tech.fort).toBe(0);
  expect(playerDeputy().plans).toHaveLength(1);
});

test('private gold is a hard floor on construction and repairs, the higher general reserve also wins', () => {
  enable();
  const reserve = PRIVATE_GOLD.at(-1) as number;
  command({ t: 'deputy', reserve });
  wallet(HUMAN).gold = reserve + BDEF.tower.gold - 1;
  expect(command({ t: 'blueprint', op: 'add', key: 'tower', x: 8, z: 8 })).toBe('');
  think();
  expect(BLD).toHaveLength(1);
  wallet(HUMAN).gold++;
  think();
  expect(wallet(HUMAN).gold).toBe(reserve);
  BLD[0].hp *= 0.2;
  think();
  expect(BLD[0].rep).toBe(0);
  const keep = DEPUTY.keeps.length - 1;
  command({ t: 'deputy', keep });
  wallet(HUMAN).gold = DEPUTY.keeps[keep].gold;
  think();
  expect(BLD[0].rep).toBe(0);
});

test('a wall upgrade must cover the entire run above the reserve', () => {
  enable();
  const w = placeBuilding('wall', 7.5, 7.5, true);
  placeBuilding('wall', 8.5, 7.5, true);
  G.nextWave = CITY.prepare;
  for (let i = 0; i < DEPUTY_STYLE.balanced.walls - 2; i++) placeBuilding('swall', -13 + i, -12, true);
  wallet(HUMAN).wood = WALL_UP.wood * 2;
  wallet(HUMAN).gold = CITY.reserve + WALL_UP.gold;
  think();
  expect(w.def.key).toBe('wall');
  expect(wallet(HUMAN).gold).toBe(CITY.reserve + WALL_UP.gold);
  wallet(HUMAN).gold += WALL_UP.gold;
  think();
  expect(w.def.key).toBe('swall');
  expect(wallet(HUMAN).gold).toBe(CITY.reserve);
});

test('a player-held wall prevents conversion of that run, the next run can still upgrade', () => {
  enable();
  const first = placeBuilding('wall', 7.5, 7.5, true);
  const held = placeBuilding('wall', 8.5, 7.5, true);
  const last = placeBuilding('wall', -7.5, 7.5, true);
  command({ t: 'ctl', ids: { buildings: [held.id] }, ai: false });
  G.nextWave = CITY.prepare;
  for (let i = 0; i < DEPUTY_STYLE.balanced.walls - 3; i++) placeBuilding('swall', -13 + i, -12, true);
  wallet(HUMAN).wood = WALL_UP.wood * 2;
  think();
  expect(first.def.key).toBe('wall');
  expect(held.def.key).toBe('wall');
  expect(last.def.key).toBe('swall');
});

test('a tower refused level three for lack of barracks does not prevent the next tower upgrade', () => {
  enable();
  placeBuilding('wall', 7, -7, true);
  G.nextWave = CITY.prepare;
  const first = placeBuilding('tower', -7, -7, true);
  expect(command({ t: 'upgrade', id: first.id })).toBe('');
  command({ t: 'ctl', ids: 'all', ai: true });
  const second = placeBuilding('tower', 7, 7, true);
  for (let i = 2; i < DEPUTY_STYLE.balanced.towers; i++) placeBuilding('tower', -9 + i * 2, 12, true);
  think();
  completeStudy('tower');
  expect(first.lv).toBe(2);
  expect(second.lv).toBe(2);
});

test('the deputy leaves player production alone and never rebuilds a taken-over casualty', () => {
  enable();
  const b = placeBuilding('barracks', -7, -7, true);
  const t = placeBuilding('tower', 10, -3, true);
  command({ t: 'deputy', delay: 'never' });
  command({ t: 'ctl', ids: { buildings: [b.id, t.id] }, ai: false });
  bDamage(t, 1e6, 'chaos');
  expect(playerDeputy().ruins).toEqual([]);
  runSim(45);
  expect(b.queue).toEqual([]);
  expect(G.tech.weapon).toBe(0);
  expect(SOL.every((s) => !s.alive)).toBe(true);
  expect(BLD.some((o) => o.alive && o.def.key === 'tower' && o.x === t.x && o.z === t.z)).toBe(false);
});
