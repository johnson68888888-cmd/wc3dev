// Vitest: control groups store, add to and recall the selection; dead or replaced members drop out of all of them.

import { beforeEach, describe, expect, test } from 'vitest';
import type { Building } from '../buildings/buildings.ts';
import { ZTYPE } from '../data/zombies.ts';
import { HUMAN } from '../sim/faction.ts';
import type { ZombieId } from '../sim/ids.ts';
import type { Soldier } from '../units/units.ts';
import { zKill } from '../zombies/zombie-damage.ts';
import { Z, zClear, zRemove, zSpawn } from '../zombies/zombies.ts';
import { BINDINGS } from './keymap.ts';
import {
  activeKey,
  groupRecall,
  groupStore,
  groups,
  groupsClear,
  mainBuilding,
  rebindSelection,
  sameKindBuildings,
  sel,
  selCenter,
  selClear,
  selPrune,
  setSubgroup,
  subCycle,
  subKeys,
} from './selection.ts';

const soldier = (slot: number, x = 0, z = 0): Soldier => ({ slot, alive: true, x, z }) as Soldier;
const BARRACKS = { key: 'barracks' };
const building = (id: number, def: object = BARRACKS): Building =>
  ({ id, alive: true, x: 5, z: 7, def, seen: true, f: HUMAN }) as Building;
const select = (...units: Soldier[]): void => {
  selClear();
  for (const s of units) sel.units.add(s);
};

test('rebinding after recovery keeps groups and never selects a replacement in the same slot', () => {
  selClear();
  groupsClear();
  const [a, b] = [soldier(0), soldier(1)];
  const first = { ...a, id: 101 as Soldier['id'] };
  const second = { ...b, id: 102 as Soldier['id'] };
  const next = { ...first };
  const recruit = { ...second, id: 103 as Soldier['id'] };
  const outpost = building(0);
  const rebuilt = { ...outpost };
  sel.bs.add(outpost);
  groupStore(1, false);
  select(first, second);
  groupStore(2, false);
  rebindSelection([next, recruit], [rebuilt]);
  expect(sel.units.size).toBe(1);
  expect(sel.units.has(next)).toBe(true);
  expect(groupRecall(1)).toBe(true);
  expect(mainBuilding()).toBe(rebuilt);
  expect(groupRecall(2)).toBe(true);
  expect(sel.units.has(next)).toBe(true);
  expect(sel.units.has(recruit)).toBe(false);
});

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

  test('buildings replace a soldier group; empty selections and groups change nothing', () => {
    select(a);
    groupStore(1, false);
    selClear();
    sel.bs.add(building(3));
    groupStore(1, true);
    expect(groups[1].units.size).toBe(0);
    expect([...groups[1].bs]).toEqual([...sel.bs]);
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

test('several buildings: the first live one leads, commands go to its kind, the dead drop out', () => {
  groupsClear();
  selClear();
  const [b0, b1, tower] = [building(0), building(1), building(2, { key: 'tower' })];
  for (const b of [b0, b1, tower]) sel.bs.add(b);
  expect(sameKindBuildings()).toEqual([b0, b1]);
  groupStore(3, false);
  b0.alive = false;
  expect(mainBuilding()).toBe(b1);
  expect(sameKindBuildings()).toEqual([b1]);
  expect(selPrune([], [b0, b1, tower])).toBe(true);
  expect([...groups[3].bs]).toEqual([b1, tower]);
  selClear();
  expect(groupRecall(3)).toBe(true);
  expect([...sel.bs]).toEqual([b1, tower]);
});

test('the selection centre is the mean of its soldiers and buildings', () => {
  selClear();
  expect(selCenter()).toBeNull();
  select(soldier(0, 0, 0), soldier(1, 2, 4));
  expect(selCenter()).toEqual({ x: 1, z: 2 });
  selClear();
  sel.bs.add(building(0));
  expect(selCenter()).toEqual({ x: 5, z: 7 });
  sel.bs.add({ ...building(1), x: 7, z: 9 });
  expect(selCenter()).toEqual({ x: 6, z: 8 });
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

describe('active subgroup (Tab)', () => {
  const kind = (key: string, slot: number): Soldier => ({ slot, alive: true, x: 0, z: 0, def: { key } }) as Soldier;
  const [a1, a2, b1, c1] = [kind('a', 0), kind('a', 1), kind('b', 2), kind('c', 3)];
  beforeEach(selClear);

  test('the first kind is active; cycling wraps both ways and needs two kinds', () => {
    select(a1, a2);
    expect([activeKey(), subCycle(1)]).toEqual(['a', false]);
    select(a1, b1, c1, a2);
    expect([subKeys(), activeKey()]).toEqual([['a', 'b', 'c'], 'a']);
    const seen = ([1, 1, 1, -1] as const).map((d) => {
      subCycle(d);
      return activeKey();
    });
    expect(seen).toEqual(['b', 'c', 'a', 'c']);
  });

  test('resets to the first kind when the active kind dies or the selection changes', () => {
    select(a1, b1, c1);
    subCycle(-1);
    expect(activeKey()).toBe('c');
    c1.alive = false;
    expect(activeKey()).toBe('a');
    c1.alive = true;
    select(b1, c1);
    expect(activeKey()).toBe('b');
    subCycle(1);
    select(c1, b1, a1);
    expect(activeKey()).toBe('c');
    selClear();
    expect([activeKey(), subCycle(1)]).toEqual([null, false]);
  });

  test('the building card follows the active kind', () => {
    const [x, y] = [building(1, { key: 'x' }), building(2, { key: 'y' })];
    selClear();
    sel.bs.add(x);
    sel.bs.add(y);
    expect(mainBuilding()).toBe(x);
    subCycle(1);
    expect([mainBuilding(), sameKindBuildings()]).toEqual([y, [y]]);
  });

  test('setSubgroup switches directly to any selected kind without dropping others', () => {
    select(a1, b1, c1);
    expect(activeKey()).toBe('a');
    expect(setSubgroup('c')).toBe(true);
    expect([activeKey(), sel.units.size]).toEqual(['c', 3]);
    expect(setSubgroup('c')).toBe(false);
    expect(setSubgroup('missing')).toBe(false);
    expect(setSubgroup('b')).toBe(true);
    expect([activeKey(), sel.units.size]).toEqual(['b', 3]);
  });
});

describe('per-frame prune cost', () => {
  test('empty selection and groups make no Set iterator calls; dead units are still pruned', () => {
    selClear();
    for (let n = 0; n < BINDINGS.group.length; n++) groups[n].units.clear();
    const orig = Set.prototype[Symbol.iterator];
    let calls = 0;
    Set.prototype[Symbol.iterator] = function (this: Set<unknown>) {
      calls++;
      return orig.call(this);
    } as typeof orig;
    try {
      expect(selPrune([], [])).toBe(false);
      expect(calls).toBe(0);
    } finally {
      Set.prototype[Symbol.iterator] = orig;
    }
    const a = soldier(0);
    select(a);
    groupStore(2, false);
    a.alive = false;
    expect(selPrune([a], [])).toBe(true);
    expect(sel.units.size + groups[2].units.size).toBe(0);
  });
});
