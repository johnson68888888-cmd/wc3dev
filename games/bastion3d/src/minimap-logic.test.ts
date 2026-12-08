// Vitest: minimap pixel <-> world mapping, marker colours and sizes, outline corners, pings; the batched redraw's
// canvas call count and squares per colour.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BLD, placeBuilding } from './buildings.ts';
import { PLAYER_PING } from './data/event-fx.ts';
import { MINIMAP as MM } from './data/view.ts';
import { ZTYPE } from './data/zombies.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { LAYOUT, N, terrData } from './grid.ts';
import { drawAlerts, drawBuildings, drawTerritory, drawUnits, territoryCache } from './minimap-draw.ts';
import {
  buildingColor,
  buildingMarkerSize,
  campVisible,
  cornerX,
  cornerY,
  markerStart,
  miniToWorld,
  pingList,
  pingPlace,
  pingsReset,
  TERR_STEP,
  viewCorner,
  worldToMini,
} from './minimap-logic.ts';
import { findSpot } from './test-fixtures.ts';
import { SOL, uSpawn } from './units.ts';
import { Z, ZSTATE, zSpawn } from './zombies.ts';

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

describe('player pings', () => {
  beforeEach(pingsReset);

  it('rejects a second ping within the cooldown, accepts one after it', () => {
    expect(pingPlace(1, 2, 10)).toBe(true);
    expect(pingPlace(3, 4, 10 + PLAYER_PING.cooldown - 0.1)).toBe(false);
    expect(pingList(10.5)).toEqual([{ x: 1, z: 2, t: 10 }]);
    expect(pingPlace(3, 4, 10 + PLAYER_PING.cooldown)).toBe(true);
    expect(pingList(10 + PLAYER_PING.cooldown)).toHaveLength(2);
  });

  it('expires a ping after its lifetime', () => {
    pingPlace(1, 2, 0);
    expect(pingList(PLAYER_PING.life)).toHaveLength(1);
    expect(pingList(PLAYER_PING.life + 0.1)).toHaveLength(0);
  });

  it('a reset forgets the cooldown', () => {
    pingPlace(1, 2, 0);
    pingsReset();
    expect(pingPlace(1, 2, 0.1)).toBe(true);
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
  ctx.fillStyle = MM.soldier;
  const s = MM.soldierSize;
  for (const u of SOL) if (u.alive) ctx.fillRect(px(u.x) - s / 2, px(u.z) - s / 2, s, s);
}

function perItemZombies(ctx: CanvasRenderingContext2D, px: (w: number) => number, dormant: boolean): void {
  ctx.fillStyle = dormant ? MM.dormant : MM.zombie;
  const s = MM.zombieSize;
  for (let i = 0; i < Z.n; i++) {
    const st = Z.state[i];
    if (st === ZSTATE.dying || (st === ZSTATE.dormant) !== dormant || Z.type[i] === ZTYPE.boss) continue;
    ctx.fillRect(px(Z.x[i]) - s / 2, px(Z.z[i]) - s / 2, s, s);
  }
}

function fillCrowd(): void {
  newGame(1);
  G.gold = 1e6;
  G.wood = 1e6;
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
