// Vitest: pathing overlay logic: #debug hash parsing, cell kinds from the real flow field, flow arrows (unit vectors
// to the next cell, downhill in distance), arrow segments, the camera window, and that the view loads only lazily.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PATH_DEBUG } from '../data/debug.ts';
import { computeFlow, fDist, flowEnter, fNext } from '../world/flow.ts';
import { CELL, gBlock, N, NN } from '../world/grid.ts';
import { arrowSegs, cellKind, cellWindow, costLine, debugViewOn, flowArrow, PATH_KIND } from './debug-path-logic.ts';
import { freshGame, wallRing } from './test-fixtures.ts';

const INF = Number.POSITIVE_INFINITY;

describe('debugViewOn', () => {
  it('matches #debug=<name> among other hash flags and lists', () => {
    expect(debugViewOn('#debug=path', 'path')).toBe(true);
    expect(debugViewOn('#webgl#perf#debug=path', 'path')).toBe(true);
    expect(debugViewOn('#debug=foo,path', 'path')).toBe(true);
    expect(debugViewOn('#perf', 'path')).toBe(false);
    expect(debugViewOn('#debug=pathx', 'path')).toBe(false);
    expect(debugViewOn('', 'path')).toBe(false);
  });
});

describe('cellKind', () => {
  it('orders blocked, source, wall, cut off, narrow, walk', () => {
    expect(cellKind(INF, true, INF)).toBe('blocked');
    expect(cellKind(1, false, 0)).toBe('source');
    expect(cellKind(30, false, 12)).toBe('wall');
    expect(cellKind(1, true, INF)).toBe('unreached');
    expect(cellKind(3, true, 5)).toBe('narrow');
    expect(cellKind(1, true, 5)).toBe('walk');
  });
  it('has a colour for every kind', () => {
    for (const k of PATH_KIND) expect(PATH_DEBUG.colors[k]).toHaveLength(3);
  });
  it('classifies the real field: trees block, camp buildings are sources, walls breakable', () => {
    freshGame();
    wallRing('wall', 89, 89, 103, 103);
    computeFlow();
    const seen = new Set<string>();
    for (let c = 0; c < NN; c++) {
      const k = cellKind(flowEnter(c), gBlock[c] === CELL.free, fDist[c]);
      seen.add(k);
      if (gBlock[c] === CELL.tree) expect(k).toBe('blocked');
    }
    for (const k of ['walk', 'source', 'wall', 'blocked']) expect(seen).toContain(k);
  });
});

describe('flowArrow', () => {
  it('points every reached cell one unit toward its next cell, never uphill', () => {
    freshGame();
    computeFlow();
    const out = new Float32Array(2);
    let arrows = 0;
    for (let c = 0; c < NN; c++) {
      const t = fNext[c];
      expect(flowArrow(c, fNext, N, out)).toBe(t >= 0);
      if (t < 0) {
        expect([out[0], out[1]]).toEqual([0, 0]);
        continue;
      }
      arrows++;
      expect(Math.hypot(out[0], out[1])).toBeCloseTo(1, 5);
      expect(Math.round(out[0] * Math.SQRT2)).toBe(Math.sign((t % N) - (c % N)));
      expect(Math.round(out[1] * Math.SQRT2)).toBe(Math.sign(((t / N) | 0) - ((c / N) | 0)));
      expect(fDist[t]).toBeLessThan(fDist[c]);
    }
    expect(arrows).toBeGreaterThan(NN / 4);
  });
});

describe('arrowSegs', () => {
  it('writes a centred shaft and two heads at the tip', () => {
    const s = { arrow: 1, head: 0.25, headAngle: Math.PI / 4 };
    const out = new Float32Array(12);
    expect(arrowSegs(10, 20, 1, 0, s, out, 0)).toBe(12);
    const r = [...out].map((v) => Math.round(v * 1000) / 1000);
    const h = Math.round(0.25 * Math.SQRT1_2 * 1000) / 1000;
    expect(r.slice(0, 4)).toEqual([9.5, 20, 10.5, 20]);
    expect(r.slice(4, 8)).toEqual([10.5, 20, 10.5 - h, 20 + h]);
    expect(r.slice(8, 12)).toEqual([10.5, 20, 10.5 - h, 20 - h]);
  });
});

describe('cellWindow and costLine', () => {
  it('clips the window to the grid', () => {
    const w = new Int32Array(4);
    expect([...cellWindow(5, 50, 10, 100, w)]).toEqual([0, 40, 15, 60]);
    expect([...cellWindow(95, 2, 10, 100, w)]).toEqual([85, 0, 99, 12]);
  });
  it('reads cost and distance, ∞ when unreachable', () => {
    expect(costLine(7, 'walk', 1, 12.345)).toBe('cell 7 walk · cost 1 · dist 12.3');
    expect(costLine(8, 'blocked', INF, INF)).toBe('cell 8 blocked · cost ∞ · dist ∞');
  });
});

describe('lazy loading', () => {
  it('only main.ts loads the view, by a dynamic import behind debugViewOn', () => {
    const dir = new URL('..', import.meta.url);
    for (const f of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
      if (!/\.tsx?$/.test(f) || f.endsWith('.test.ts')) continue;
      const src = readFileSync(new URL(f, dir), 'utf8');
      expect(src, f).not.toMatch(/from '[^']*debug-path-view\.ts'/);
    }
    const main = readFileSync(new URL('app/main.ts', dir), 'utf8');
    expect(main).toMatch(
      /debugViewOn\(location\.hash, 'path'\) \? new \(await import\('\.\.\/dev\/debug-path-view\.ts'\)\)/,
    );
  });
  it('the view module allocates nothing on import: only declarations and the class at top level', () => {
    const src = readFileSync(new URL('debug-path-view.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/^(const|let) \w+ = new /m);
    expect(src).not.toMatch(/^(scene|document)\./m);
  });
});
