// Vitest: minimap zombie dots are deduplicated per minimap pixel: a crowd costs one rect per pixel, same pixel set;
// camps are ringed per tier.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { MINIMAP_FIRE } from '../data/minimap-fire.ts';
import { MINIMAP as MM } from '../data/view.ts';
import { ZTYPE } from '../data/zombies.ts';
import { pal } from '../render/palette.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { windAt } from '../weather/wind-sim.ts';
import { CELL, gBlock, gFire, MAP, N } from '../world/grid.ts';
import { zClear, zSpawn } from '../zombies/zombies.ts';
import { drawCamps } from './minimap-camps.ts';
import { drawFire, drawUnits } from './minimap-draw.ts';
import { worldToMini } from './minimap-logic.ts';
import { coneOffsets, windBucket } from './minimap-risk.ts';

const SIDE = 200;
let scale = 1;
const CLUSTERS = 50;
const PER_CLUSTER = 60;

class RectPath {
  centres: [number, number][] = [];
  rect(x: number, y: number, w: number, h: number): void {
    this.centres.push([x + w / 2, y + h / 2]);
  }
  moveTo(): void {}
  arc(): void {}
}

/** Pixels (floor of the centre) painted per fill colour, plus the rect count per colour. */
function paint(): Map<string, { pixels: Set<number>; rects: number }> {
  const out = new Map<string, { pixels: Set<number>; rects: number }>();
  const ctx = {
    fillStyle: '',
    fill(p: RectPath) {
      const e = out.get(this.fillStyle) ?? { pixels: new Set<number>(), rects: 0 };
      out.set(this.fillStyle, e);
      e.rects += p.centres.length;
      for (const [x, y] of p.centres) e.pixels.add(Math.floor(y) * SIDE + Math.floor(x));
    },
    stroke() {},
  };
  drawUnits(ctx as unknown as CanvasRenderingContext2D, scale);
  return out;
}

describe('minimap zombie dots', () => {
  beforeEach(() => {
    vi.stubGlobal('Path2D', RectPath);
    newGame(1, 1, { ...DEFAULT_MAP, fog: 'off' });
    MAP.fog = 'off';
    scale = SIDE / N;
    zClear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('paints a clustered crowd with one rect per pixel and the same pixel set as per-zombie dots', () => {
    const oldAwake = new Set<number>();
    const oldDormant = new Set<number>();
    const pixel = (x: number, z: number): number =>
      Math.floor(worldToMini(z, N, scale)) * SIDE + Math.floor(worldToMini(x, N, scale));
    for (let c = 0; c < CLUSTERS; c++) {
      const cx = ((c % 10) * 17 + 20.5) / scale - N / 2;
      const cz = (Math.floor(c / 10) * 17 + 20.5) / scale - N / 2;
      for (let k = 0; k < PER_CLUSTER; k++) {
        const x = cx + (k % 6) * 0.02;
        const z = cz + (Math.floor(k / 6) % 6) * 0.02;
        const dormant = c % 5 === 4;
        zSpawn(ZTYPE.walker, x, z, !dormant);
        (dormant ? oldDormant : oldAwake).add(pixel(x, z));
      }
    }
    const out = paint();
    const awake = out.get(pal().enemy);
    const dormant = out.get(pal().dormant);
    expect(awake?.rects).toBeLessThanOrEqual(CLUSTERS);
    expect(awake?.pixels).toEqual(oldAwake);
    expect(dormant?.pixels).toEqual(oldDormant);
    expect(dormant?.rects).toBe(oldDormant.size);
  });
});

const fill = (): { fills: Map<string, number>; strokes: number; ctx: CanvasRenderingContext2D } => {
  const r = { fills: new Map<string, number>(), strokes: 0 };
  const ctx = {
    fillStyle: '',
    fill(p: RectPath) {
      r.fills.set(this.fillStyle, (r.fills.get(this.fillStyle) ?? 0) + p.centres.length);
    },
    stroke() {
      r.strokes++;
    },
  };
  return {
    ...r,
    ctx: ctx as unknown as CanvasRenderingContext2D,
    get strokes() {
      return r.strokes;
    },
    get fills() {
      return r.fills;
    },
  };
};

describe('minimap fire layer', () => {
  beforeEach(() => {
    vi.stubGlobal('Path2D', RectPath);
    newGame(1, 1, { ...DEFAULT_MAP, fog: 'off' });
    MAP.fog = 'off';
    scale = SIDE / N;
    gFire.fill(0);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('paints no fire without fire', () => {
    const f = fill();
    drawFire(f.ctx, scale);
    expect(f.fills.size).toBe(0);
    expect(f.strokes).toBe(0);
  });

  it('paints one rect per lit cell in the fire colour', () => {
    gFire[5 * N + 7] = 3;
    gFire[40 * N + 90] = 9;
    const f = fill();
    drawFire(f.ctx, scale);
    expect(f.fills.get(MINIMAP_FIRE.colour)).toBe(2);
    expect(f.strokes).toBe(0);
  });

  it('rings a burning building', () => {
    const b = BLD.find((x) => x.alive);
    if (!b) throw new Error('no building');
    gFire[b.cells[0]] = 4;
    const f = fill();
    drawFire(f.ctx, scale);
    expect(f.strokes).toBe(1);
  });
});

describe('minimap fire risk layer', () => {
  beforeEach(() => {
    vi.stubGlobal('Path2D', RectPath);
    newGame(1, 1, { ...DEFAULT_MAP, fog: 'off' });
    MAP.fog = 'off';
    scale = SIDE / N;
    gFire.fill(0);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('paints amber risk squares for trees downwind of a fire, under the fire dots', () => {
    const cx = 100;
    const cz = 100;
    for (let z = cz - 12; z <= cz + 12; z++) for (let x = cx - 12; x <= cx + 12; x++) gBlock[z * N + x] = CELL.tree;
    gFire[cz * N + cx] = 5;
    const w = windAt(G.time);
    const expected = new Set<number>();
    for (let k = 0, o = coneOffsets(windBucket(w.dir)); k < o.length; k += 2)
      expected.add((cz + o[k + 1]) * N + cx + o[k]);
    const f = fill();
    drawFire(f.ctx, scale);
    expect(f.fills.get(MINIMAP_FIRE.risk.colour)).toBe(expected.size);
    expect([...f.fills.keys()]).toEqual([MINIMAP_FIRE.risk.colour, MINIMAP_FIRE.colour]);
    gFire.fill(0);
    const g = fill();
    drawFire(g.ctx, scale);
    expect(g.fills.size).toBe(0);
  });
});

describe('minimap camps', () => {
  beforeEach(() => vi.stubGlobal('Path2D', RectPath));
  afterEach(() => vi.unstubAllGlobals());

  it('strokes uncleared camps once per tier in the tier colour; cleared camps are left out', () => {
    newGame(1, 1, DEFAULT_MAP);
    G.camps = [
      { x: 10, z: 10, tier: 0, left: 3, refilledAt: 0 },
      { x: 30, z: 10, tier: 2, left: 1, refilledAt: 0 },
      { x: 50, z: 10, tier: 1, left: 0, refilledAt: 0 },
    ];
    const strokes: string[] = [];
    const ctx = {
      strokeStyle: '',
      lineWidth: 0,
      stroke(this: { strokeStyle: string }) {
        strokes.push(this.strokeStyle);
      },
    };
    drawCamps(ctx as unknown as CanvasRenderingContext2D, SIDE / N);
    expect(strokes).toEqual([MM.camp[0], MM.camp[2]]);
  });

  it('pulses a refilled camp for a bounded time and stops immediately on clear', () => {
    newGame(1);
    const arc = vi.spyOn(RectPath.prototype, 'arc');
    const c = { x: 10, z: 10, tier: 1, left: 1, refilledAt: 10 };
    G.camps = [c];
    const draw = (age: number): void => {
      G.time = c.refilledAt + age;
      drawCamps({ stroke: () => {} } as CanvasRenderingContext2D, 1);
    };
    draw(MM.campPulse.period / 2);
    draw(MM.campPulse.seconds + MM.campPulse.period / 2);
    c.left = 0;
    draw(MM.campPulse.period / 2);
    expect(arc.mock.calls.map((args: number[]) => args[2])).toEqual([MM.campR + MM.campPulse.grow, MM.campR]);
    arc.mockRestore();
  });
});
