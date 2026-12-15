// Minimap layers (territory, buildings, units, camps, fog of war, alerts) drawn with few canvas calls: squares of one
// colour go into one Path2D and are filled once (buildings, soldiers and the boss over a dark edge); the territory and
// fog layers are cached (LAYOUT.terrVer / visionVer), the fog at one pixel per vision cell, scaled up soft.
import { TAU } from '@wc3dev/core';
import { lootShown } from '../app/prefs.ts';
import { bossIndex } from '../boss/boss.ts';
import { BLD } from '../buildings/buildings.ts';
import { VISION } from '../data/game.ts';
import { MINIMAP_FIRE as FIRE_MM } from '../data/minimap-fire.ts';
import { RUNE_DEF } from '../data/runes.ts';
import { MINIMAP as MM } from '../data/view.ts';
import { ZTYPE } from '../data/zombies.ts';
import { bBurning } from '../fire/building-fire.ts';
import { pal } from '../render/palette.ts';
import { FOE_TERR, HUMAN, holds, isAlly } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { SOL } from '../units/units.ts';
import { cellX, cellZ, gFire, gFireWords, LAYOUT, N, terrData } from '../world/grid.ts';
import { explored, fogOn, inSight, VN, vExplored, visionVer, vVisible, zInSight } from '../world/vision.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { type AlertPing, alertPings, pingPhase } from './alerts.ts';
import {
  buildingColor,
  buildingMarkerSize,
  FOG_SHADE,
  fogShade,
  markerStart,
  pingList,
  TERR_STEP,
  worldToMini,
} from './minimap-logic.ts';
import { riskCells } from './minimap-risk.ts';

type Ctx = CanvasRenderingContext2D;

/** Territory layer: one canvas holding the tint, rebuilt only when the territory mask or the canvas size changes. */
export interface TerritoryCache {
  canvas: HTMLCanvasElement | null;
  ver: number;
  /** visionVer it was drawn at: enemy ground shows where explored */
  fog: number;
  size: number;
}

export const territoryCache = (): TerritoryCache => ({ canvas: null, ver: -1, fog: -1, size: 0 });

/** Forgets the cached layer (new map: terrData is a new array and terrVer may repeat). */
export function territoryForget(c: TerritoryCache): void {
  c.ver = -1;
}

/** Composites the territory tint (1 drawImage); rebuilds it first when stale. */
export function drawTerritory(ctx: Ctx, c: TerritoryCache, size: number, newCanvas: () => HTMLCanvasElement): void {
  if (!c.canvas) c.canvas = newCanvas();
  if (c.ver !== LAYOUT.terrVer || c.fog !== visionVer || c.size !== size) {
    c.ver = LAYOUT.terrVer;
    c.fog = visionVer;
    const ctx2 = c.canvas.getContext('2d') as Ctx;
    if (c.size !== size || c.canvas.width !== size || c.canvas.height !== size) {
      c.size = size;
      c.canvas.width = c.canvas.height = size;
    } else ctx2.clearRect(0, 0, size, size);
    paintTerritory(ctx2, size / N);
  }
  ctx.drawImage(c.canvas, 0, 0);
}

function paintTerritory(ctx: Ctx, scale: number): void {
  const own = new Path2D();
  const foe = new Path2D(); // enemy ground (the horde's rot), where explored
  const s = scale * TERR_STEP;
  const bits = FOE_TERR[HUMAN] as number;
  for (let iz = 0; iz < N; iz += TERR_STEP)
    for (let ix = 0; ix < N; ix += TERR_STEP) {
      const c = iz * N + ix;
      if (holds(terrData, c, HUMAN)) own.rect(ix * scale, iz * scale, s, s);
      else if (terrData[c] & bits && explored(cellX(c), cellZ(c))) foe.rect(ix * scale, iz * scale, s, s);
    }
  fillPath(ctx, MM.territory, own);
  fillPath(ctx, MM.rot, foe);
}

/** Squares of side `s` centred on pixel (x, y), added to the path of their colour. */
const dot = (p: Path2D, x: number, y: number, s: number): void => p.rect(x - s / 2, y - s / 2, s, s);

function fillPath(ctx: Ctx, colour: string, p: Path2D): void {
  ctx.fillStyle = colour;
  ctx.fill(p);
}

/** Fills `p` over a 1 px dark edge, so a marker stands off the ground under it. */
function markPath(ctx: Ctx, colour: string, p: Path2D): void {
  ctx.strokeStyle = MM.outline;
  ctx.lineWidth = 1;
  ctx.stroke(p);
  fillPath(ctx, colour, p);
}

const byColour = new Map<string, Path2D>();

export function drawBuildings(ctx: Ctx, scale: number): void {
  byColour.clear();
  for (const b of BLD) {
    if (!b.alive || !b.seen) continue;
    const colour = buildingColor(b.def.key, !!b.def.wall, !isAlly(HUMAN, b.f));
    const p = byColour.get(colour) ?? new Path2D();
    byColour.set(colour, p);
    const s = buildingMarkerSize(b.def.w, scale);
    p.rect(markerStart(b.x, s, N, scale), markerStart(b.z, s, N, scale), s, s);
  }
  for (const [colour, p] of byColour) markPath(ctx, colour, p);
}

/** Burning cells (trees, ground) in sight as small dots, burning buildings in sight as rings, flammable cells downwind
 * of them as amber squares beneath; nothing when no fire. */
export function drawFire(ctx: Ctx, scale: number): void {
  riskSquares(ctx, scale);
  fireCells(ctx, scale);
  fireRings(ctx, scale);
}

/** Flammable cells downwind of burning cells in sight, translucent amber under the fire dots. */
function riskSquares(ctx: Ctx, scale: number): void {
  const r = riskCells();
  if (r.n === 0) return;
  const p = new Path2D();
  for (let i = 0; i < r.n; i++) {
    const c = r.cells[i];
    dot(p, ((c % N) + 0.5) * scale, (Math.floor(c / N) + 0.5) * scale, FIRE_MM.risk.cellSize);
  }
  fillPath(ctx, FIRE_MM.risk.colour, p);
}

function fireCells(ctx: Ctx, scale: number): void {
  const cells = new Path2D();
  let any = false;
  for (let w = 0; w < gFireWords.length; w++) {
    if (gFireWords[w] === 0) continue;
    for (let c = w * 4; c < w * 4 + 4; c++) {
      if (gFire[c] === 0 || !inSight(cellX(c), cellZ(c))) continue;
      dot(cells, ((c % N) + 0.5) * scale, (Math.floor(c / N) + 0.5) * scale, FIRE_MM.cellSize);
      any = true;
    }
  }
  if (any) fillPath(ctx, FIRE_MM.colour, cells);
}

function fireRings(ctx: Ctx, scale: number): void {
  const rings = new Path2D();
  let ringed = false;
  for (const b of BLD) {
    if (!b.alive || !bBurning(b) || !inSight(b.x, b.z)) continue;
    const x = worldToMini(b.x, N, scale);
    const r = buildingMarkerSize(b.def.w, scale) / 2 + FIRE_MM.ringPad;
    rings.moveTo(x + r, worldToMini(b.z, N, scale));
    rings.arc(x, worldToMini(b.z, N, scale), r, 0, TAU);
    ringed = true;
  }
  if (!ringed) return;
  ctx.strokeStyle = FIRE_MM.colour;
  ctx.lineWidth = FIRE_MM.ringWidth;
  ctx.stroke(rings);
}

const PX_AWAKE = 1;
const PX_DORMANT = 2;
let pxMap = new Uint8Array(0);
let pxSide = 0;

/** Marks each zombie in sight on the minimap pixel grid (awake / dormant bits), so a crowd costs one rect per pixel. */
function markZombies(side: number, scale: number): void {
  if (pxSide !== side) {
    pxMap = new Uint8Array(side * side);
    pxSide = side;
  } else pxMap.fill(0);
  const half = N / 2;
  const fog = fogOn();
  for (let i = 0; i < Z.n; i++) {
    const st = Z.state[i];
    if (st === ZSTATE.dying || Z.type[i] === ZTYPE.boss) continue;
    if (fog && !zInSight(i)) continue;
    const ix = Math.floor((Z.x[i] + half) * scale);
    const iz = Math.floor((Z.z[i] + half) * scale);
    if (ix < 0 || iz < 0 || ix >= side || iz >= side) continue;
    pxMap[iz * side + ix] |= st === ZSTATE.dormant ? PX_DORMANT : PX_AWAKE;
  }
}

/** One rect per marked pixel carrying `bit`, centred on the pixel. */
function pixelPath(bit: number, size: number): Path2D {
  const p = new Path2D();
  for (let k = 0; k < pxMap.length; k++) {
    if (pxMap[k] & bit) dot(p, (k % pxSide) + 0.5, Math.floor(k / pxSide) + 0.5, size);
  }
  return p;
}

/** Zombies in sight (awake, dormant), soldiers, loot and runes, then the boss, in this paint order. */
export function drawUnits(ctx: Ctx, scale: number): void {
  const px = (w: number): number => worldToMini(w, N, scale);
  markZombies(Math.ceil(N * scale), scale);
  fillPath(ctx, pal().enemy, pixelPath(PX_AWAKE, MM.zombieSize));
  fillPath(ctx, pal().dormant, pixelPath(PX_DORMANT, MM.zombieSize));
  const soldiers = new Path2D();
  for (const u of SOL) if (u.alive) dot(soldiers, px(u.x), px(u.z), MM.soldierSize);
  markPath(ctx, pal().friend, soldiers);
  drawLoot(ctx, px);
  const b = bossIndex();
  if (b < 0 || Z.state[b] === ZSTATE.dying || !zInSight(b)) return;
  const boss = new Path2D();
  dot(boss, px(Z.x[b]), px(Z.z[b]), MM.bossSize);
  markPath(ctx, pal().boss, boss);
}

/** Items on the ground and field runes as dots. */
function drawLoot(ctx: Ctx, px: (w: number) => number): void {
  const loot = new Path2D();
  for (const l of G.loot.drops) if (lootShown(l.gear.q)) dot(loot, px(l.x), px(l.z), MM.lootSize);
  fillPath(ctx, MM.loot, loot);
  if (!G.runes.length) return;
  for (const rn of G.runes) {
    const p = new Path2D();
    dot(p, px(rn.x), px(rn.z), MM.lootSize + 1);
    fillPath(ctx, RUNE_DEF[rn.kind].mini, p);
  }
}

/** Fog layer: one canvas of one pixel per vision cell, rebuilt only when the vision grid or fog on/off changes. */
export interface FogCache {
  canvas: HTMLCanvasElement | null;
  ver: number;
  on: boolean;
}

export const fogCache = (): FogCache => ({ canvas: null, ver: -1, on: false });

/** Forgets the cached layer (new map: visionVer may repeat, VN may change). */
export function fogForget(c: FogCache): void {
  c.ver = -1;
}

/** Fog of war over the layers below, across a minimap `size` px square: never-seen ground dark, explored ground out
 *  of sight dimmed. One smoothed drawImage, so the fog's edge is a soft fade instead of steps (rebuilt first when the
 *  vision grid changed). */
export function drawFog(ctx: Ctx, c: FogCache, size: number, newCanvas: () => HTMLCanvasElement): void {
  if (!fogOn()) return;
  if (!c.canvas) c.canvas = newCanvas();
  if (c.ver !== visionVer || !c.on) {
    c.ver = visionVer;
    c.on = true;
    const ctx2 = c.canvas.getContext('2d') as Ctx;
    if (c.canvas.width !== VN || c.canvas.height !== VN) c.canvas.width = c.canvas.height = VN;
    else ctx2.clearRect(0, 0, VN, VN);
    paintFog(ctx2);
  }
  const side = (VN * VISION.cell * size) / N;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(c.canvas, 0, 0, side, side);
}

/** One rect per run of equal shade along a row, one pixel per vision cell. */
function paintFog(ctx: Ctx): void {
  const dim = new Path2D();
  const dark = new Path2D();
  for (let iz = 0; iz < VN; iz++) {
    const row = iz * VN;
    let ix = 0;
    while (ix < VN) {
      const shade = fogShade(vExplored[row + ix], vVisible[row + ix]);
      let end = ix + 1;
      while (end < VN && fogShade(vExplored[row + end], vVisible[row + end]) === shade) end++;
      if (shade !== FOG_SHADE.none) (shade === FOG_SHADE.dim ? dim : dark).rect(ix, iz, end - ix, 1);
      ix = end;
    }
  }
  fillPath(ctx, MM.fogDim, dim);
  fillPath(ctx, MM.fogDark, dark);
}

/** Under-attack pings (red) and the player's own (blue): rings growing from the spot, repeating while they live. */
export function drawAlerts(ctx: Ctx, scale: number): void {
  drawRings(ctx, scale, alertPings(G.time), pal().alert);
  drawRings(ctx, scale, pingList(G.time), MM.ping);
}

function drawRings(ctx: Ctx, scale: number, list: readonly AlertPing[], colour: string): void {
  if (!list.length) return;
  const rings = new Path2D();
  for (const p of list) {
    const x = worldToMini(p.x, N, scale);
    const r = MM.alertR * (0.3 + pingPhase(G.time - p.t));
    rings.moveTo(x + r, worldToMini(p.z, N, scale));
    rings.arc(x, worldToMini(p.z, N, scale), r, 0, TAU);
  }
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.5;
  ctx.stroke(rings);
}
