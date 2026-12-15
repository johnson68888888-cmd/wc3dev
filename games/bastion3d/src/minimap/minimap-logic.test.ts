// Vitest: minimap pixel <-> world mapping, marker colours and sizes, outline corners, pings; the batched redraw's
// canvas call count and squares per colour; fog of war shades and zombies hidden out of sight.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { PALETTES } from '../data/palette.ts';
import { MINIMAP as MM } from '../data/view.ts';
import { ZTYPE } from '../data/zombies.ts';
import { findSpot } from '../dev/test-fixtures.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { LAYOUT, N, terrData } from '../world/grid.ts';
import { VN, vExplored, vVisible, zInSight } from '../world/vision.ts';
import { Z, ZSTATE, zSpawn } from '../zombies/zombies.ts';
import {
  drawAlerts,
  drawBuildings,
  drawFog,
  drawTerritory,
  drawUnits,
  fogCache,
  territoryCache,
} from './minimap-draw.ts';
import {
  buildingColor,
  buildingMarkerSize,
  campVisible,
  cornerX,
  cornerY,
  FOG_SHADE,
  fogShade,
  markerStart,
  miniToWorld,
  pingPlace,
  pingsReset,
  TERR_STEP,
  viewCorner,
  viewOutline,
  worldToMini,
} from './minimap-logic.ts';

const MN = 100;
const box = { left: 10, top: 20, width: 200, height: 200 };

describe('minimap mapping', () => {
  it('maps the canvas corners and centre of a click to the map edges and middle', () => {
    const out = { x: 0, z: 0 };
    expect(miniToWorld(10, 20, box, MN, out)).toEqual({ x: -50, z: -50 });
    expect(miniToWorld(110, 120, box, MN, out)).toEqual({ x: 0, z: 0 });
    expect(miniToWorld(210, 220, box, MN, out)).toEqual({ x: 50, z: 50 });
  });

  it('reuses the output object', () => {
    const out = { x: 0, z: 0 };
    expect(miniToWorld(110, 120, box, MN, out)).toBe(out);
  });

  it('world to pixels is the inverse of the click mapping', () => {
    const scale = box.width / MN;
    const out = miniToWorld(60, 170, box, MN, { x: 0, z: 0 });
    expect(worldToMini(out.x, MN, scale)).toBeCloseTo(60 - box.left);
    expect(worldToMini(out.z, MN, scale)).toBeCloseTo(170 - box.top);
  });

  it('centres a square marker on its world coordinate', () => {
    expect(markerStart(0, 4, MN, 2)).toBe(MN - 2);
  });

  it('clamps outline corners to the view margin', () => {
    expect(viewCorner(1e6)).toBe(MM.viewClamp);
    expect(viewCorner(-1e6)).toBe(-MM.viewClamp);
    expect(viewCorner(3)).toBe(3);
  });

  it('outlines the camera view as its own trapezoid, clipped to run along the map edge', () => {
    // inside the map: the four corners as they are
    expect(viewOutline([40, 160, 130, 70], [50, 50, 120, 120], 300, 1)).toEqual([40, 50, 160, 50, 130, 120, 70, 120]);
    // past the left edge: the part outside becomes a run along x = 1
    expect(viewOutline([-40, 60, 60, -40], [100, 100, 200, 200], 300, 1)).toEqual([1, 100, 60, 100, 60, 200, 1, 200]);
    // entirely off the map: nothing to draw
    expect(viewOutline([-50, -20, -20, -50], [0, 0, 10, 10], 300, 1)).toEqual([]);
  });

  it('walks the screen corners clockwise from the top-left', () => {
    const c = [0, 1, 2, 3].map((k) => [cornerX(k, 800), cornerY(k, 600)]);
    expect(c).toEqual([
      [0, 0],
      [800, 0],
      [800, 600],
      [0, 600],
    ]);
  });
});

describe('minimap markers', () => {
  it('colours walls by material, the camp centre and other buildings', () => {
    expect(buildingColor('wall', true)).toBe(MM.woodWall);
    expect(buildingColor('swall', true)).toBe(MM.stoneWall);
    expect(buildingColor('cc', false)).toBe(MM.cc);
    expect(buildingColor('house', false)).toBe(MM.building);
  });

  it('never draws a building smaller than a dot', () => {
    expect(buildingMarkerSize(1, 0.1)).toBe(MM.buildingMin);
    expect(buildingMarkerSize(4, 2)).toBe(8);
  });

  it('shows camps until cleared', () => {
    expect(campVisible(3)).toBe(true);
    expect(campVisible(0)).toBe(false);
  });
});

const SIZE = 200;
const log: string[] = [];
/** colour -> "x,y,w,h" squares as painted (fill of a path, or a single fillRect) */
const painted = new Map<string, string[]>();

class FakePath {
  rects: string[] = [];
  rect(x: number, y: number, w: number, h: number): void {
    this.rects.push([x, y, w, h].map((v) => v.toFixed(4)).join(','));
  }
  moveTo(): void {}
  arc(): void {}
}

function paint(colour: string, rects: string[]): void {
  painted.set(colour, [...(painted.get(colour) ?? []), ...rects]);
}

/** A context recording every method call and style write; its canvas children get one, too. */
function fakeCtx(): CanvasRenderingContext2D {
  let fill = '';
  const methods: Record<string, (...a: unknown[]) => void> = {
    fill: (p) => paint(fill, (p as FakePath).rects),
    fillRect: (...a) => paint(fill, [(a as number[]).map((v) => v.toFixed(4)).join(',')]),
  };
  return new Proxy({} as CanvasRenderingContext2D, {
    get:
      (_t, name: string) =>
      (...a: unknown[]) => {
        log.push(name);
        methods[name]?.(...a);
      },
    set: (_t, name: string, v: unknown) => {
      log.push(`set ${name}`);
      if (name === 'fillStyle') fill = v as string;
      return true;
    },
  });
}

const newCanvas = (): HTMLCanvasElement =>
  ({ width: 0, height: 0, getContext: fakeCtx }) as unknown as HTMLCanvasElement;

/** The pre-batching drawing: one fillStyle write and one fillRect per item. */
function drawPerItem(ctx: CanvasRenderingContext2D, scale: number): void {
  const px = (w: number): number => worldToMini(w, N, scale);
  ctx.fillStyle = MM.territory;
  for (let iz = 0; iz < N; iz += TERR_STEP)
    for (let ix = 0; ix < N; ix += TERR_STEP)
      if (terrData[iz * N + ix]) ctx.fillRect(ix * scale, iz * scale, scale * TERR_STEP, scale * TERR_STEP);
  for (const b of BLD) {
    if (!b.alive) continue;
    const s = buildingMarkerSize(b.def.w, scale);
    ctx.fillStyle = buildingColor(b.def.key, !!b.def.wall);
    ctx.fillRect(markerStart(b.x, s, N, scale), markerStart(b.z, s, N, scale), s, s);
  }
  perItemZombies(ctx, px, false);
  perItemZombies(ctx, px, true);
  ctx.fillStyle = PALETTES.off.friend;
  const s = MM.soldierSize;
  for (const u of SOL) if (u.alive) ctx.fillRect(px(u.x) - s / 2, px(u.z) - s / 2, s, s);
}

function perItemZombies(ctx: CanvasRenderingContext2D, px: (w: number) => number, dormant: boolean): void {
  ctx.fillStyle = dormant ? PALETTES.off.dormant : PALETTES.off.enemy;
  const s = MM.zombieSize;
  const seen = new Set<string>();
  for (let i = 0; i < Z.n; i++) {
    const st = Z.state[i];
    if (st === ZSTATE.dying || (st === ZSTATE.dormant) !== dormant || Z.type[i] === ZTYPE.boss) continue;
    const x = Math.floor(px(Z.x[i]));
    const y = Math.floor(px(Z.z[i]));
    if (seen.has(`${x},${y}`)) continue;
    seen.add(`${x},${y}`);
    ctx.fillRect(x + 0.5 - s / 2, y + 0.5 - s / 2, s, s);
  }
}

/** 3000 zombies over the camp and beyond, with fog of war off (all drawn), unless `fog`. */
function fillCrowd(fog = false): void {
  newGame(1, 1, { ...DEFAULT_MAP, fog: fog ? 'on' : 'off' });
  wallet(HUMAN).gold = 1e6;
  wallet(HUMAN).wood = 1e6;
  for (let i = 0; i < 3000; i++) zSpawn(0, (i % 100) - 50, Math.floor(i / 100) - 15, i % 5 !== 0);
  for (let i = 0; i < 60; i++) placeBuilding(i % 2 ? 'wall' : 'house', ...findSpot(i % 2 ? 'wall' : 'house'), true);
  for (let i = 0; i < 30; i++) uSpawn('ranger', i - 15, 10);
}

const sorted = (m: Map<string, string[]>): [string, string[]][] =>
  [...m].map(([k, v]): [string, string[]] => [k, [...v].sort()]).sort();

describe('minimap redraw', () => {
  beforeEach(() => {
    vi.stubGlobal('Path2D', FakePath);
    log.length = 0;
    painted.clear();
    pingsReset();
    fillCrowd();
    pingPlace(3, 4, G.time);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('paints the same squares per colour with >=100x fewer canvas calls', () => {
    drawPerItem(fakeCtx(), SIZE / N);
    const before = { calls: log.length, squares: sorted(painted) };
    log.length = 0;
    painted.clear();
    const ctx = fakeCtx();
    drawTerritory(ctx, territoryCache(), SIZE, newCanvas);
    drawBuildings(ctx, SIZE / N);
    drawUnits(ctx, SIZE / N);
    drawAlerts(ctx, SIZE / N);
    const after = { calls: log.length, squares: sorted(painted) };
    for (const [colour, rects] of before.squares) {
      const got = after.squares.find(([c]) => c === colour)?.[1] ?? [];
      expect(got.length, colour).toBe(rects.length);
      expect(got, colour).toEqual(rects);
    }
    expect(Z.n).toBeGreaterThanOrEqual(3000);
    expect(before.calls).toBeGreaterThan(3000);
    expect(after.calls).toBeLessThan(40);
    expect(before.calls / after.calls).toBeGreaterThanOrEqual(100);
  });

  it('rebuilds the territory layer only when terrVer changes', () => {
    const cache = territoryCache();
    const ctx = fakeCtx();
    drawTerritory(ctx, cache, SIZE, newCanvas);
    log.length = 0;
    drawTerritory(ctx, cache, SIZE, newCanvas);
    expect(log).toEqual(['drawImage']);
    LAYOUT.terrVer++;
    log.length = 0;
    drawTerritory(ctx, cache, SIZE, newCanvas);
    expect(log).toContain('fill');
    expect(log.at(-1)).toBe('drawImage');
  });
});

describe('fog of war on the minimap', () => {
  beforeEach(() => {
    vi.stubGlobal('Path2D', FakePath);
    painted.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('shades never-seen cells dark, explored ones out of sight dim, cells in sight not at all', () => {
    expect([fogShade(0, 0), fogShade(1, 0), fogShade(1, 1)]).toEqual([FOG_SHADE.dark, FOG_SHADE.dim, FOG_SHADE.none]);
  });

  it('draws only the zombies in sight', () => {
    fillCrowd(true);
    let shown = 0;
    for (let i = 0; i < Z.n; i++) shown += +zInSight(i);
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(Z.n);
    drawUnits(fakeCtx(), SIZE / N);
    expect((painted.get(PALETTES.off.enemy)?.length ?? 0) + (painted.get(PALETTES.off.dormant)?.length ?? 0)).toBe(
      shown,
    );
  });

  it('covers every vision cell out of sight, in runs along rows', () => {
    fillCrowd(true);
    vVisible.fill(0, 0, VN); // first row: explored, out of sight
    vExplored.fill(1, 0, VN);
    drawFog(fakeCtx(), fogCache(), SIZE, newCanvas);
    const s = 1; // one fog pixel per vision cell
    const area = (colour: string): number =>
      (painted.get(colour) ?? []).reduce((a, r) => a + Number(r.split(',')[2]) / s, 0);
    let dim = 0;
    let dark = 0;
    for (let c = 0; c < VN * VN; c++) {
      dim += +(vExplored[c] && !vVisible[c]);
      dark += +!vExplored[c];
    }
    expect(area(MM.fogDim)).toBeCloseTo(dim);
    expect(area(MM.fogDark)).toBeCloseTo(dark);
    expect(painted.get(MM.fogDim)?.[0]).toBe(['0', '0', VN * s, s].map((v) => Number(v).toFixed(4)).join(','));
  });
});
