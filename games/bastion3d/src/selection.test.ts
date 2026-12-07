// Vitest: control groups store, add to and recall the selection; dead or replaced members drop out of all of them.
import { beforeEach, describe, expect, test } from 'vitest';
import type { Building } from './buildings.ts';
import { BINDINGS } from './data/bindings.ts';
import { ZTYPE } from './data/zombies.ts';
import type { ZombieId } from './ids.ts';
import { groupRecall, groupStore, groups, groupsClear, sel, selCenter, selClear, selPrune } from './selection.ts';
import type { Soldier } from './units.ts';
import { Z, zClear, zKill, zRemove, zSpawn } from './zombies.ts';

const soldier = (slot: number, x = 0, z = 0): Soldier => ({ slot, alive: true, x, z }) as Soldier;
const building = (id: number): Building => ({ id, alive: true, x: 5, z: 7 }) as Building;
const select = (...units: Soldier[]): void => {
  selClear();
  for (const s of units) sel.units.add(s);
};

describe('control groups', () => {
  const [a, b, c] = [soldier(0, 0, 0), soldier(1, 2, 4), soldier(2)];
  beforeEach(() => {
    groupsClear();
    selClear();
  });

  test('one group per group key', () => {
    expect(groups.length).toBe(BINDINGS.group.length);
  });

  test('store replaces the group, add joins it, recall selects it', () => {
    select(a, b);
    expect(groupStore(0, false)).toBe(true);
    select(c);
    groupStore(0, true);
    expect([...groups[0].units]).toEqual([a, b, c]);
    select(c);
    groupStore(0, false);
    expect([...groups[0].units]).toEqual([c]);
    select(a);
    expect(groupRecall(0)).toBe(true);
    expect([...sel.units]).toEqual([c]);
  });

  test('a building replaces the group; empty selections and groups change nothing', () => {
    select(a);
    groupStore(1, false);
    selClear();
    sel.b = building(3);
    groupStore(1, true);
    expect(groups[1].units.size).toBe(0);
    expect(groups[1].b).toBe(sel.b);
    selClear();
    expect(groupStore(1, false)).toBe(false);
    select(a);
    expect(groupRecall(2)).toBe(false);
    expect([...sel.units]).toEqual([a]);
  });

  test('pruning drops the dead and the replaced from the selection and every group', () => {
    select(a, b);
    groupStore(0, false);
    groupStore(4, false);
    b.alive = false;
    expect(selPrune([a, b], [])).toBe(true);
    expect([...sel.units]).toEqual([a]);
    expect([...groups[4].units]).toEqual([a]);
    expect(selPrune([soldier(0)], [])).toBe(true);
    expect(sel.units.size + groups[0].units.size).toBe(0);
    expect(selPrune([], [])).toBe(false);
  });
});

test('the selection centre is its soldiers mean or its building', () => {
  selClear();
  expect(selCenter()).toBeNull();
  select(soldier(0, 0, 0), soldier(1, 2, 4));
  expect(selCenter()).toEqual({ x: 1, z: 2 });
  selClear();
  sel.b = building(0);
  expect(selCenter()).toEqual({ x: 5, z: 7 });
});

describe('a selected zombie', () => {
  beforeEach(() => {
    groupsClear();
    selClear();
    zClear();
  });

  test('follows its row, joins no group, and drops out once it dies', () => {
    zSpawn(ZTYPE.walker, 9, 9, false);
    const i = zSpawn(ZTYPE.walker, 3, 4, false);
    sel.z = { id: Z.id[i] as ZombieId, row: i };
    expect(selCenter()).toEqual({ x: 3, z: 4 });
    expect(groupStore(0, false)).toBe(false);
    zRemove(0); // the last row (ours) moves into row 0
    expect(selPrune([], [])).toBe(false);
    expect(sel.z?.row).toBe(0);
    zKill(0);
    expect(selPrune([], [])).toBe(true);
    expect(sel.z).toBe(null);
  });
});
