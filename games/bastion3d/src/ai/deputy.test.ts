// Build deputy L1 rules: off by default; repairs below the threshold, rebuilds fallen buildings in place after the
// delay, adds a house when population is full, spends only above the reserve, yields to the player's commands.
import { beforeEach, expect, test } from 'vitest';
import { BLD, type Building, bDamage, bDestroy, placeBuilding } from '../buildings/buildings.ts';
import { repairCost } from '../buildings/repair.ts';
import { DEPUTY } from '../data/ai.ts';
import { BDEF } from '../data/buildings.ts';
import { FACTION } from '../data/factions.ts';
import { findSpot, freeNearFp, freshGame, runSim } from '../dev/test-fixtures.ts';
import { CMD, command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, wallet } from '../sim/game-state.ts';
import { popUsed } from '../units/units.ts';
import { playerDeputy } from './control-state.ts';

const P = FACTION.player;
const think = (): void => {
  runSim(DEPUTY.think + 0.05);
};
/** Damages b to `frac` of its full hp. */
const hurt = (b: Building, frac: number): void => {
  b.hp = b.mhp * frac;
  b.hitT = -99;
};

beforeEach(() => {
  freshGame(true);
  for (const b of BLD) b.hp = b.mhp;
});

test('the deputy starts switched off and the switch is a logged player command', () => {
  expect(playerDeputy()).toMatchObject({ on: false, keep: DEPUTY.keepDefault, style: 'balanced' });
  const t = placeBuilding('tower', ...findSpot('tower'), true);
  hurt(t, 0.3);
  think();
  expect(t.rep).toBe(0);
  expect(command({ t: 'deputy', on: true, keep: 0 })).toBe('');
  expect(CMD.log.at(-1)?.cmd).toEqual({ t: 'deputy', on: true, keep: 0 });
  expect(command({ t: 'deputy', keep: DEPUTY.keeps.length })).toBe('badKeep');
  expect(command({ t: 'deputy', on: true, f: FACTION.horde })).toBe('notYours');
});

test('repairs a building below repairBelow, leaves one above it, logs none of its own commands', () => {
  command({ t: 'deputy', on: true, keep: 0 });
  const logged = CMD.log.length;
  const low = placeBuilding('tower', ...findSpot('tower'), true);
  const high = placeBuilding('house', ...findSpot('house'), true);
  hurt(low, DEPUTY.repairBelow - 0.1);
  hurt(high, DEPUTY.repairBelow + 0.1);
  think();
  expect(low.rep).toBeGreaterThan(0);
  think();
  expect(high.rep).toBe(0);
  expect(CMD.log.length).toBe(logged);
  expect(G.factions[P].mem.lastTarget).toBe(low.id);
});

test('spends only above the reserve', () => {
  command({ t: 'deputy', on: true, keep: 1 });
  const keep = DEPUTY.keeps[1];
  const t = placeBuilding('tower', ...findSpot('tower'), true);
  hurt(t, 0.2);
  const cost = repairCost(t) ?? { gold: 0, wood: 0 };
  wallet(HUMAN).gold = keep.gold + cost.gold - 1;
  wallet(HUMAN).wood = keep.wood + cost.wood;
  think();
  expect(t.rep).toBe(0);
  wallet(HUMAN).gold += 1;
  think();
  expect(t.rep).toBeGreaterThan(0);
  expect(wallet(HUMAN).gold).toBe(keep.gold);
});

test('rebuilds a fallen building in place after rebuildDelay, not a demolished one', () => {
  command({ t: 'deputy', on: true, keep: 0 });
  const t = placeBuilding('tower', ...findSpot('tower'), true);
  const h = placeBuilding('house', ...findSpot('house'), true);
  bDamage(t, t.mhp * 2, 'chaos');
  expect(t.alive).toBe(false);
  expect(command({ t: 'demolish', id: h.id })).toBe('');
  runSim(DEPUTY.rebuildDelay - 0.5);
  const at = (b: Building) => BLD.filter((o) => o.alive && o.def.key === b.def.key && o.x === b.x && o.z === b.z);
  expect(at(t)).toEqual([]);
  runSim(1 + DEPUTY.think);
  expect(at(t).length).toBe(1);
  expect(at(h)).toEqual([]);
  expect(playerDeputy().ruins).toEqual([]);
});

test('drops a ruin when the player builds on its spot', () => {
  command({ t: 'deputy', on: true, keep: 0 });
  const h = placeBuilding('house', ...findSpot('house'), true);
  bDestroy(h);
  expect(playerDeputy().ruins.length).toBe(1);
  expect(command({ t: 'build', key: 'house', x: h.x, z: h.z })).toBe('');
  runSim(1);
  expect(playerDeputy().ruins).toEqual([]);
});

test('skips the rally building on this and subsequent thinks until returned', () => {
  command({ t: 'deputy', on: true, keep: 0 });
  const b = placeBuilding('barracks', ...findSpot('barracks'), true);
  hurt(b, 0.3);
  // step to just before the deputy's think, then the player sets the rally point
  while ((G.step + 1 + P) % Math.round(DEPUTY.think * 20) !== 0) runSim(0.01);
  expect(command({ t: 'rally', id: b.id, x: b.x + 3, z: b.z })).toBe('');
  runSim(0.01);
  expect(G.factions[P].mem.thinks).toBe(1);
  expect(b.rep).toBe(0);
  think();
  expect(b.rep).toBe(0);
  expect(command({ t: 'ctl', ids: { buildings: [b.id] }, ai: true })).toBe('');
  think();
  expect(b.rep).toBeGreaterThan(0);
});

test('builds a house next to a house when population is full and soldiers can be trained', () => {
  command({ t: 'deputy', on: true, keep: 0 });
  placeBuilding('barracks', ...findSpot('barracks'), true);
  const h0 = placeBuilding('house', ...freeNearFp('house', 8, 8), true);
  runSim(0.1);
  const houses = () => BLD.filter((b) => b.alive && b.def.key === 'house');
  G.popCap[HUMAN] = popUsed(HUMAN);
  think();
  const site = houses().find((b) => b !== h0);
  expect(site).toBeDefined();
  expect(Math.max(Math.abs((site?.x ?? 0) - h0.x), Math.abs((site?.z ?? 0) - h0.z))).toBeLessThanOrEqual(
    DEPUTY.houseReach,
  );
  expect(wallet(HUMAN).wood).toBe(5000 - BDEF.house.wood);
  G.popCap[HUMAN] = popUsed(HUMAN);
  think();
  expect(houses().length).toBe(2); // one site at a time
});
