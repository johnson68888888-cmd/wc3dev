// End-to-end siege rules on a fixed patch, without either commander.
import { expect, test } from 'vitest';
import { FACTION } from '../data/factions.ts';
import { WITCH } from '../data/siege.ts';
import { ZRANK, ZTYPE } from '../data/zombies.ts';
import { freshGame, openGround } from '../dev/test-fixtures.ts';
import { EV } from '../sim/events.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { uSpawn } from '../units/units.ts';
import { zFocus, zNearest } from '../units/z-nearest.ts';
import { waveClock } from '../zombies/waves.ts';
import { makeWitch } from '../zombies/witch.ts';
import { Z, zIndex, zSpawn } from '../zombies/zombies.ts';
import { placeBuilding } from './buildings.ts';

test.each([1, 1.5, 2.2])('only hard carries a fixed witch from wave seven (difficulty %s)', (diff) => {
  newGame(diff, 3);
  while (G.wave < G.rules.waves) {
    G.time = G.nextWave;
    waveClock();
    const escorts = G.spawnQ.filter((q) => q.at === undefined && q.elite === ZRANK.witch);
    expect(escorts).toHaveLength(diff === 1.5 && G.wave >= WITCH.from ? 1 : 0);
    G.spawnQ.length = 0;
  }
});

test('front-line fire stays on a wounded walker while marksmen and towers intercept a breaker', () => {
  freshGame(true);
  const walker = zSpawn(ZTYPE.walker, 12, 10);
  Z.hp[walker] = 1;
  const breaker = zSpawn(ZTYPE.fat, 19, 10);
  Z.rank[breaker] = ZRANK.breaker;
  zIndex();
  zFocus(true);
  expect(zNearest(10, 10, 12)).toBe(walker);
  zFocus(true, false, true);
  expect(zNearest(10, 10, 12)).toBe(breaker);
  zFocus(true, true);
  expect(zNearest(10, 10, 12)).toBe(breaker);
  expect(zNearest(10, 10, 12)).toBe(walker);
});

function siege(totem: boolean): number {
  freshGame(true, 'off');
  openGround(24, 24, 16);
  const nest = placeBuilding('nest', 32, 24, true);
  nest.claim = nest.def.terr;
  const pit = placeBuilding('pit', 30, 31, true);
  const spike = placeBuilding('spike', 26, 24, true);
  if (totem) placeBuilding('totem', 30, 17, true).seen = true;
  nest.seen = spike.seen = pit.seen = true;
  for (const z of [21, 24, 27]) uSpawn('mortar', 13, z).ai = false;
  for (const z of [19, 21, 23, 25, 27, 29]) uSpawn('sniper', 12, z).ai = false;
  const h = wallet(FACTION.horde);
  const before = h.essence;
  // One wounded walker in the pit radius, one beside a witch with one second left on its cast.
  const witch = zSpawn(ZTYPE.walker, 32, 13);
  makeWitch(witch);
  Z.cast[witch] = 1;
  for (const z of [14, 29]) Z.hp[zSpawn(ZTYPE.walker, 27, z)] = 1;
  let income = false;
  const noCommander = () => {};
  for (let i = 0; i < 180 * SIM_HZ && nest.alive; i++) {
    simStep(1 / SIM_HZ, noCommander);
    EV.clear();
    if (G.siege.meals[pit.id]?.length && h.essence > before) income = true;
  }
  expect(income).toBe(true);
  expect(G.siege.raised).toBeGreaterThan(0);
  expect(nest.alive).toBe(false);
  return G.time;
}

test('three mortars take a warded nest within 150% of the unwarded time', () => {
  const bare = siege(false);
  expect(siege(true)).toBeLessThanOrEqual(1.5 * bare);
});
