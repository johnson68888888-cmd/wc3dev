// Garrison vs fire: a burning building lets its soldiers out the next step (hp / kills kept) and refuses new entries.
import { expect, test } from 'vitest';
import { GARRISON } from '../data/units.ts';
import { freeNear, freeNearFp, freshGame, openGround, runSim } from '../dev/test-fixtures.ts';
import { bBurning, igniteBuilding } from '../fire/building-fire.ts';
import { command } from '../sim/commands.ts';
import { why } from '../sim/reason.ts';
import { SOL, type Soldier, uSpawn } from '../units/units.ts';
import { type Building, placeBuilding } from './buildings.ts';

/** A finished tower with `n` rangers (hp / kills marked) already inside. */
function garrisonedTower(n: number): { b: Building; list: Soldier[] } {
  freshGame(true);
  const [x, z] = freeNearFp('tower', 12, 0);
  openGround(x, z, 12);
  const b = placeBuilding('tower', x, z, true);
  const list: Soldier[] = [];
  for (let i = 0; i < n; i++) {
    const s = uSpawn('ranger', ...freeNear(x - 4 + i, z + 4));
    s.hp -= 3 + i;
    s.kills = 2 + i;
    list.push(s);
  }
  const ids = list.map((s) => s.id);
  expect(command({ t: 'garrison', ids, id: b.id })).toBe('');
  expect(runSim(20, () => b.garN === n)).toBe(true);
  return { b, list };
}

test('a burning tower lets its garrison out next step, keeping hp and kills', () => {
  const { b, list } = garrisonedTower(2);
  const held = list.map((s) => [s.hp, s.kills]).sort();
  igniteBuilding(b);
  expect(bBurning(b)).toBe(true);
  runSim(0.05);
  expect(b.garN).toBe(0);
  const out = SOL.filter((s) => s.alive && s.def.key === 'ranger');
  expect(out.length).toBe(2);
  expect(out.map((s) => [s.hp, s.kills]).sort()).toEqual(held);
  for (const s of out) expect(s.z).toBeGreaterThan(b.z + b.def.w / 2 + GARRISON.out - 1);
});

test('an unburnt tower keeps its garrison', () => {
  const { b } = garrisonedTower(2);
  runSim(2);
  expect(bBurning(b)).toBe(false);
  expect(b.garN).toBe(2);
});

test('entry into a burning building is refused', () => {
  const { b } = garrisonedTower(1);
  const extra = uSpawn('ranger', ...freeNear(b.x - 4, b.z + 4));
  expect(command({ t: 'garrison', ids: [extra.id], id: b.id })).toBe('');
  igniteBuilding(b);
  expect(command({ t: 'garrison', ids: [extra.id], id: b.id })).toBe(why('garrisonBurning'));
});

test('a soldier walking to a tower that ignites stays the same soldier', () => {
  freshGame(true);
  const [x, z] = freeNearFp('tower', 12, 0);
  openGround(x, z, 12);
  const b = placeBuilding('tower', x, z, true);
  const s = uSpawn('ranger', ...freeNear(x - 8, z + 8));
  const id = s.id;
  const rangers = SOL.filter((u) => u.def.key === 'ranger').length;
  expect(command({ t: 'garrison', ids: [id], id: b.id })).toBe('');
  igniteBuilding(b);
  runSim(15, () => false);
  expect(SOL.includes(s)).toBe(true);
  expect(s.alive).toBe(true);
  expect(s.id).toBe(id);
  expect(s.enter).toBe(-1);
  expect(b.garN).toBe(0);
  expect(SOL.filter((u) => u.def.key === 'ranger').length).toBe(rangers);
});
