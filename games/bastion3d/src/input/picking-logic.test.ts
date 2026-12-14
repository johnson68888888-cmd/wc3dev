// Vitest: pick radii, screen rectangles, click and box selection rules.
import { describe, expect, it } from 'vitest';
import { SOLDIER } from '../data/units.ts';
import { LOOT_VIEW, PLACE_VIEW } from '../data/view.ts';
import {
  boxSelect,
  clickClears,
  clickOne,
  dropPickRatio,
  inRect,
  type PickSel,
  pickRatio,
  smartTarget,
  zombieAimY,
  zombiePickR,
} from './picking-logic.ts';

const mk = (): PickSel<string, string> => ({ units: new Set(), bs: new Set(), z: null });
const clear = (s: PickSel<string, string>) => () => {
  s.units.clear();
  s.bs.clear();
  s.z = null;
};

describe('pick distances', () => {
  it('small bodies pick at the base radius, big ones from further away', () => {
    expect(zombiePickR(SOLDIER.rad / 2)).toBe(PLACE_VIEW.pickPx);
    expect(zombiePickR(SOLDIER.rad * 3)).toBeCloseTo(PLACE_VIEW.pickPx * 3);
  });

  it('ratio is 1 at the pick radius edge and 0 on the point', () => {
    expect(pickRatio(10, 10, 10, 10, 5)).toBe(0);
    expect(pickRatio(15, 10, 10, 10, 5)).toBe(1);
  });

  it('aims at the chest of the zombie, scaled with its size', () => {
    expect(zombieAimY(2, 1.5)).toBeCloseTo(2 * 1.5 * PLACE_VIEW.zombiePickY);
  });
});

describe('items on the ground', () => {
  it('a click within the drop radius hits the drop before the ground', () => {
    const r = LOOT_VIEW.pickPx;
    expect(smartTarget(false, dropPickRatio(100, 100, 0.5, 100 + r * 0.9, 100) < 1)).toBe('drop');
    expect(smartTarget(false, dropPickRatio(100, 100, 0.5, 100 + r * 1.1, 100) < 1)).toBe('ground');
  });

  it('a zombie under the pointer comes first; a drop behind the camera is never hit', () => {
    expect(smartTarget(true, dropPickRatio(100, 100, 0.5, 100, 100) < 1)).toBe('zombie');
    expect(smartTarget(false, dropPickRatio(100, 100, 1.2, 100, 100) < 1)).toBe('ground');
  });
});

describe('screen rectangle', () => {
  const r = [10, 10, 20, 20] as const;
  it('contains its edges, not points outside or behind the camera', () => {
    expect(inRect(10, 20, 0.5, r)).toBe(true);
    expect(inRect(9.9, 15, 0.5, r)).toBe(false);
    expect(inRect(15, 20.1, 0.5, r)).toBe(false);
    expect(inRect(15, 15, 1.1, r)).toBe(false);
  });
});

describe('click selection', () => {
  it('a plain click selects one thing alone', () => {
    const s = mk();
    s.units.add('a');
    clickOne(s.units, 'b', false, 1, false, clear(s), () => []);
    expect([...s.units]).toEqual(['b']);
  });

  it('shift adds, and shift on a selected one removes it', () => {
    const s = mk();
    clickOne(s.units, 'a', true, 1, false, clear(s), () => []);
    clickOne(s.units, 'b', true, 1, false, clear(s), () => []);
    expect([...s.units]).toEqual(['a', 'b']);
    clickOne(s.units, 'a', true, 1, false, clear(s), () => []);
    expect([...s.units]).toEqual(['b']);
  });

  it('shift on top of a looked-at zombie starts a new selection', () => {
    const s = mk();
    s.z = {};
    s.units.add('a');
    clickOne(s.units, 'b', true, 1, true, clear(s), () => []);
    expect([...s.units]).toEqual(['b']);
    expect(s.z).toBeNull();
  });

  it('a double click takes every one of the kind', () => {
    const s = mk();
    clickOne(s.units, 'a', false, 2, false, clear(s), () => ['a', 'b', 'c']);
    expect([...s.units]).toEqual(['a', 'b', 'c']);
  });

  it('empty ground clears unless shift is held; a zombie hit always does', () => {
    expect(clickClears(false, false)).toBe(true);
    expect(clickClears(true, false)).toBe(false);
    expect(clickClears(true, true)).toBe(true);
  });
});

describe('box selection', () => {
  it('takes the soldiers, and buildings only when there is no soldier', () => {
    const s = mk();
    boxSelect(s, ['u1'], () => ['b1'], false, clear(s));
    expect([[...s.units], [...s.bs]]).toEqual([['u1'], []]);
    boxSelect(s, [], () => ['b1', 'b2'], false, clear(s));
    expect([[...s.units], [...s.bs]]).toEqual([[], ['b1', 'b2']]);
  });

  it('shift adds soldiers to a soldier selection', () => {
    const s = mk();
    s.units.add('u0');
    boxSelect(s, ['u1'], () => ['b1'], true, clear(s));
    expect([[...s.units], [...s.bs]]).toEqual([['u0', 'u1'], []]);
  });

  it('shift with buildings on a building selection adds them', () => {
    const s = mk();
    s.bs.add('b0');
    boxSelect(s, [], () => ['b1'], true, clear(s));
    expect([...s.bs]).toEqual(['b0', 'b1']);
  });

  it('a shift box that hits nothing keeps the soldier selection', () => {
    const s = mk();
    s.units.add('u0');
    boxSelect(s, [], () => ['b1'], true, clear(s));
    boxSelect(s, [], () => [], true, clear(s));
    expect([[...s.units], [...s.bs]]).toEqual([['u0'], []]);
  });

  it('a plain box over nothing clears the selection', () => {
    const s = mk();
    s.units.add('u0');
    boxSelect(s, [], () => [], false, clear(s));
    expect(s.units.size).toBe(0);
  });
});
