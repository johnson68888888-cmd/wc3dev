// groupHp: hp fraction of a control group, weighted by max hp, low below 40%.
import { describe, expect, it } from 'vitest';
import type { Building } from '../buildings/buildings.ts';
import type { Selection } from '../input/selection.ts';
import type { Soldier } from '../units/units.ts';
import { GROUP_LOW, groupHp } from './group-hp.ts';

const MAX = 100;
const sol = (hp: number, alive = true): Soldier => ({ hp, alive, def: { hp: MAX } }) as unknown as Soldier;
const bld = (hp: number, mhp: number, alive = true): Building => ({ hp, mhp, alive }) as unknown as Building;
const group = (units: Soldier[], bs: Building[] = []): Selection => ({
  units: new Set(units),
  bs: new Set(bs),
  z: null,
});

describe('groupHp', () => {
  it('full group is 1 and not low', () => {
    expect(groupHp(group([sol(MAX), sol(MAX)]))).toEqual({ frac: 1, low: false });
  });
  it('half-hurt is 0.5 and not low', () => {
    expect(groupHp(group([sol(MAX / 2), sol(MAX / 2)]))).toEqual({ frac: 0.5, low: false });
  });
  it('30% is low', () => {
    const r = groupHp(group([sol(MAX * 0.3)]));
    expect(r.frac).toBeCloseTo(0.3);
    expect(r.low).toBe(true);
    expect(r.frac).toBeLessThan(GROUP_LOW);
  });
  it('soldiers and a building weigh by max hp; the dead are ignored', () => {
    const r = groupHp(group([sol(MAX), sol(0, false)], [bld(100, 300), bld(0, 900, false)]));
    expect(r.frac).toBeCloseTo((MAX + 100) / (MAX + 300));
    expect(r.low).toBe(false);
  });
  it('empty group is 0 and low', () => {
    expect(groupHp(group([]))).toEqual({ frac: 0, low: true });
  });
});
