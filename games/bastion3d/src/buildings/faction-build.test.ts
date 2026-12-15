// Buildings by faction (design/horde-buildings.md 2.2, 2.4): income and population go to the building's faction,
// territory only to factions that claim ground, and the build command checks the issuing faction's own list.
import { beforeEach, expect, test } from 'vitest';
import { BDEF } from '../data/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { findSpot, freshGame } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN, holds } from '../sim/faction.ts';
import { ecoRecalc } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { reasonKey } from '../sim/reason.ts';
import { terrData } from '../world/grid.ts';
import { footprint, placeBuilding } from './buildings.ts';
import { buildCheck } from './tech.ts';

beforeEach(() => freshGame(true));

test("a building's income and population room go to its own faction", () => {
  ecoRecalc();
  const gold = G.income[HUMAN].gold;
  const pop = G.popCap[HUMAN];
  placeBuilding('house', ...findSpot('house'), true, FACTION.neutral);
  ecoRecalc();
  expect(G.income[HUMAN].gold).toBe(gold);
  expect(G.popCap[HUMAN]).toBe(pop);
  expect(G.income[FACTION.neutral].gold).toBe(BDEF.house.ig);
  expect(G.popCap[FACTION.neutral]).toBe(BDEF.house.pop);
});

test('only factions that claim ground get territory bits', () => {
  const at = findSpot('house');
  const b = placeBuilding('house', ...at, true, FACTION.neutral);
  for (const c of b.cells) expect(holds(terrData, c, FACTION.neutral)).toBe(false);
  const mine = placeBuilding('house', ...findSpot('house'), true);
  for (const c of mine.cells) expect(holds(terrData, c, HUMAN)).toBe(true);
});

test("the build command checks the issuing faction's own building list", () => {
  const at = findSpot('house');
  expect(reasonKey(command({ t: 'build', key: 'house', x: at[0], z: at[1], f: FACTION.horde }))).toBe('notBuilder');
  expect(buildCheck(HUMAN, BDEF.house, footprint(BDEF.house, ...at))).toBe('');
});
