// Vitest: placement footprints along a drag, affordability along a row, ghost keys, ranges, commit outcome.
import { describe, expect, it } from 'vitest';
import { BLD_RULES } from '../data/building-rules.ts';
import { BDEF } from '../data/buildings.ts';
import { PLACE_VIEW } from '../data/view.ts';
import { CELL } from '../world/grid.ts';
import {
  cellCentre,
  cellFree,
  commitOutcome,
  countBuildable,
  endsPlacement,
  GROUND_MISS,
  groundCentres,
  judgeFootprints,
  newPreviewKey,
  placeCentres,
  placeRange,
  previewKey,
  rowKey,
  samePreview,
  sawTipText,
  selectedRange,
  territoryFadeStep,
} from './place-logic.ts';

const HALF = 50;
const centres = (def: { w: number; wall?: boolean }, gx: number, gz: number, drag: [number, number] | null) => {
  const out: [number, number][] = [];
  placeCentres(def, gx, gz, drag, HALF, (x, z) => out.push([x, z]));
  return out;
};

describe('footprint centres', () => {
  it('one footprint at the cursor without a drag or while still on the start cell', () => {
    expect(centres(BDEF.house, 3.2, -4.7, null)).toEqual([[3.2, -4.7]]);
    const bx = Math.floor(3.2 + HALF);
    const bz = Math.floor(-4.7 + HALF);
    expect(centres(BDEF.house, 3.2, -4.7, [bx, bz])).toEqual([[3.2, -4.7]]);
  });

  it('a wall drag fills the line of cells between start and cursor', () => {
    const out = centres(BDEF.wall, 4.5, 0.5, [HALF, HALF]);
    expect(out[0]).toEqual([0.5, 0.5]);
    expect(out.at(-1)).toEqual([4.5, 0.5]);
    expect(out).toHaveLength(5);
  });

  it('a row of buildings runs along the longer axis, spaced by the building width', () => {
    const w = BDEF.house.w;
    const out = centres(BDEF.house, 0.5, 3 * w + 0.5, [HALF, HALF]);
    expect(out).toHaveLength(4);
    expect(out.map((c) => c[1])).toEqual([0, 1, 2, 3].map((k) => 0.5 + k * w));
    expect(new Set(out.map((c) => c[0]))).toEqual(new Set([0.5]));
  });

  it('a row drawn backwards counts down, and is capped at rowMax', () => {
    const w = BDEF.house.w;
    const back = centres(BDEF.house, -2 * w + 0.5, 0.5, [HALF, HALF]);
    expect(back.map((c) => c[0])).toEqual([0.5, 0.5 - w, 0.5 - 2 * w]);
    const long = centres(BDEF.house, -HALF + 0.5, 0.5, [HALF + 40, HALF]);
    expect(long).toHaveLength(PLACE_VIEW.rowMax);
  });

  it('cell centres sit half a cell in', () => {
    expect(cellCentre(HALF, HALF)).toBe(0.5);
  });
});

describe('judging a row', () => {
  const fps = [{ ok: false }, { ok: false }, { ok: false }];
  const cost = { gold: 10, wood: 5 };

  it('all pass with enough funds', () => {
    const seen: number[] = [];
    const r = judgeFootprints(
      fps,
      cost,
      { gold: 30, wood: 15 },
      () => '',
      (_f, i) => seen.push(i),
    );
    expect(r).toBe('');
    expect(fps.every((f) => f.ok)).toBe(true);
    expect(seen).toEqual([0, 1, 2]);
  });

  it('cost adds up along the row: the last ones run out of funds', () => {
    const r = judgeFootprints(
      fps,
      cost,
      { gold: 25, wood: 100 },
      () => '',
      () => {},
    );
    expect(r).toBe('noRes');
    expect(fps.map((f) => f.ok)).toEqual([true, true, false]);
  });

  it('a blocked footprint reports its reason without spending, and the first reason wins', () => {
    const reasons = ['', '太近了', '被挡住'];
    let i = 0;
    const r = judgeFootprints(
      fps,
      cost,
      { gold: 20, wood: 10 },
      () => reasons[i++],
      () => {},
    );
    expect(r).toBe('太近了');
    expect(fps.map((f) => f.ok)).toEqual([true, false, false]);
  });

  it('counts the buildable ones of a row, -1 for a single footprint', () => {
    expect(countBuildable([{ ok: true }])).toBe(-1);
    expect(countBuildable([{ ok: true }, { ok: false }, { ok: true }])).toBe(2);
  });
});

describe('ghost, range and fade', () => {
  it('a ghost cell is free on open ground inside the territory; the camp centre clears trees anywhere flat', () => {
    expect(cellFree(CELL.free, true, 'house')).toBe(true);
    expect(cellFree(CELL.free, false, 'house')).toBe(false);
    expect(cellFree(CELL.tree, true, 'house')).toBe(false);
    expect(cellFree(CELL.tree, true, 'steam-plant')).toBe(true);
    expect(cellFree(CELL.tree, false, 'steam-plant')).toBe(false);
    expect(cellFree(CELL.free, false, 'cc')).toBe(true);
    expect(cellFree(CELL.tree, false, 'cc')).toBe(true);
    expect(cellFree(CELL.water, true, 'cc')).toBe(false);
  });

  it('row ghost keys are stable per building and position', () => {
    expect(rowKey('house', 3)).toBe('house#3');
    expect(rowKey('house', 3)).toBe(rowKey('house', 3));
    expect(rowKey('tower', 0)).toBe('tower#0');
  });

  it('shows the range ring for towers and the sawmill reach, none for plain buildings', () => {
    expect(placeRange({ key: 'tower', range: BDEF.tower.range })).toBe(BDEF.tower.range);
    expect(placeRange(BDEF.saw)).toBe(BLD_RULES.sawReach);
    expect(placeRange(BDEF.house)).toBe(0);
  });

  it('the selected-building ring needs a living, finished building with a range', () => {
    expect(selectedRange(null)).toBe(0);
    expect(selectedRange({ alive: true, done: true, st: { range: 17 } })).toBe(17);
    expect(selectedRange({ alive: true, done: false, st: { range: 17 } })).toBe(0);
    expect(selectedRange({ alive: false, done: true, st: { range: 17 } })).toBe(0);
    expect(selectedRange({ alive: true, done: true, st: {} })).toBe(0);
  });

  it('the territory overlay eases toward 1 while placing and 0 after, never overshooting', () => {
    const up = territoryFadeStep(0, true, 0.01);
    expect(up).toBeGreaterThan(0);
    expect(up).toBeLessThan(1);
    expect(territoryFadeStep(0.5, true, 100)).toBe(1);
    expect(territoryFadeStep(1, false, 100)).toBe(0);
  });
});

describe('commit', () => {
  it('counts the commands that went through and keeps the first refusal', () => {
    expect(commitOutcome([null, '太近了', undefined, '被挡住'])).toEqual({ built: 2, why: '太近了' });
    expect(commitOutcome(['noRes'])).toEqual({ built: 0, why: 'noRes' });
  });

  it('placement ends after a single non-wall build unless the multi key is held', () => {
    expect(endsPlacement(1, false, false)).toBe(true);
    expect(endsPlacement(1, false, true)).toBe(false);
    expect(endsPlacement(3, true, false)).toBe(false);
    expect(endsPlacement(0, false, false)).toBe(false);
  });
});

describe('preview key', () => {
  const layout = { ver: 1, terrVer: 2 };
  const funds = { gold: 100.7, wood: 50.2, popCap: 10, step: 7 };
  const keyOf = (o: {
    gx?: number;
    gz?: number;
    drag?: [number, number] | null;
    layout?: typeof layout;
    funds?: typeof funds;
    key?: 'house' | 'tower';
  }) =>
    previewKey(
      newPreviewKey(),
      o.key ?? 'house',
      o.gx ?? 3.2,
      o.gz ?? -4.7,
      o.drag ?? null,
      o.layout ?? layout,
      o.funds ?? funds,
    );

  it('equal inputs give the same key, and sub-unit moves inside a half cell or fractions of gold do not', () => {
    const a = keyOf({});
    expect(samePreview(a, keyOf({}))).toBe(true);
    expect(samePreview(a, keyOf({ gx: 3.3 }))).toBe(true);
    expect(samePreview(a, keyOf({ funds: { ...funds, gold: 100.1 } }))).toBe(true);
  });

  it('each input changes the key', () => {
    const a = keyOf({});
    const others = [
      keyOf({ key: 'tower' }),
      keyOf({ gx: 4 }),
      keyOf({ gz: -6 }),
      keyOf({ drag: [1, 2] }),
      keyOf({ drag: [1, 3] }),
      keyOf({ layout: { ...layout, ver: 2 } }),
      keyOf({ layout: { ...layout, terrVer: 3 } }),
      keyOf({ funds: { ...funds, gold: 99 } }),
      keyOf({ funds: { ...funds, wood: 49 } }),
      keyOf({ funds: { ...funds, popCap: 12 } }),
      keyOf({ funds: { ...funds, step: 8 } }),
    ];
    for (const o of others) expect(samePreview(a, o)).toBe(false);
    expect(samePreview(keyOf({ drag: [1, 2] }), keyOf({ drag: [1, 3] }))).toBe(false);
  });
});

describe('pointer off the ground', () => {
  it('yields no footprints and a different preview key than a hit', () => {
    const out: [number, number][] = [];
    const emit = (x: number, z: number) => out.push([x, z]);
    groundCentres(false, BDEF.house, 3.2, -4.7, null, HALF, emit);
    expect(out).toHaveLength(0);
    groundCentres(true, BDEF.house, 3.2, -4.7, null, HALF, emit);
    expect(out).toHaveLength(1);
    const layout = { ver: 1, terrVer: 2 };
    const funds = { gold: 100, wood: 50, popCap: 10, step: 7 };
    const hit = previewKey(newPreviewKey(), 'house', 3.2, -4.7, null, layout, funds);
    const miss = previewKey(newPreviewKey(), 'house', GROUND_MISS, GROUND_MISS, null, layout, funds);
    expect(samePreview(hit, miss)).toBe(false);
  });
});

describe('sawmill placement tip', () => {
  it('names the claimable trees, the wood they hold and the yield per tick', () => {
    const text = sawTipText(BLD_RULES.sawTrees, BLD_RULES.sawTrees * BLD_RULES.woodPerTree, 8, 5);
    expect(text).toContain(`${BLD_RULES.sawTrees} 棵`);
    expect(text).toContain(`${BLD_RULES.sawTrees * BLD_RULES.woodPerTree} 木`);
    expect(text).toContain('+8 木');
  });
});
