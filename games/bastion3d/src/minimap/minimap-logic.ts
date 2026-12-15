// Minimap decisions without DOM: pixel <-> world mapping, marker colours and sizes, the camera outline clamp,
// fog of war shades, player pings (cooldown, lifetime).
import { clamp } from '@wc3dev/core';
import { PLAYER_PING } from '../data/event-fx.ts';
import { MINIMAP as MM } from '../data/view.ts';

/** Where a minimap click lands in the world: client point (cx, cy) in the canvas box, map of `n` cells, centre 0. */
export function miniToWorld(
  cx: number,
  cy: number,
  box: { left: number; top: number; width: number; height: number },
  n: number,
  out: { x: number; z: number },
): { x: number; z: number } {
  out.x = ((cx - box.left) / box.width) * n - n / 2;
  out.z = ((cy - box.top) / box.height) * n - n / 2;
  return out;
}

/** World x or z to minimap pixels (`scale` pixels per world unit, map of `n` cells). */
export function worldToMini(w: number, n: number, scale: number): number {
  return (w + n / 2) * scale;
}

/** Fill colour of a building marker: walls by material, the camp centre, everything else. */
export function buildingColor(key: string, wall: boolean, foe = false): string {
  if (foe) return MM.foe;
  if (wall) return key === 'wall' ? MM.woodWall : MM.stoneWall;
  return key === 'cc' ? MM.cc : MM.building;
}

/** Side of a building marker, px: its footprint, never smaller than a dot. */
export function buildingMarkerSize(w: number, scale: number): number {
  return Math.max(w * scale, MM.buildingMin);
}

/** Top-left of a square marker of side `size` centred on world coordinate `w`. */
export function markerStart(w: number, size: number, n: number, scale: number): number {
  return worldToMini(w, n, scale) - size / 2;
}

/** A camp ring is drawn while any of its zombies are left. */
export function campVisible(left: number): boolean {
  return left > 0;
}

/** Camera outline corner (world coordinate) kept inside the map margin. */
export function viewCorner(w: number): number {
  return clamp(w, -MM.viewClamp, MM.viewClamp);
}

/** The camera outline on the minimap: the ground the camera sees (corners `xs` / `ys`, minimap px, in order) clipped
 *  to the square `inset` px inside a `side` px map, so near an edge it runs along the edge instead of being cut off.
 *  Returns the outline's corners as x, y pairs (empty when the view is off the map). */
export function viewOutline(xs: readonly number[], ys: readonly number[], side: number, inset: number): number[] {
  let pts: number[] = [];
  for (let k = 0; k < xs.length; k++) pts.push(xs[k], ys[k]);
  for (const axis of [0, 1] as const) {
    pts = clipEdge(pts, axis, inset, 1);
    pts = clipEdge(pts, axis, side - inset, -1);
  }
  return pts;
}

/** One Sutherland-Hodgman step: the polygon `pts` (x, y pairs) cut to the side of the line `axis` (0 x, 1 y) =
 *  `edge` where (v - edge) * dir >= 0. */
function clipEdge(pts: readonly number[], axis: 0 | 1, edge: number, dir: number): number[] {
  const out: number[] = [];
  const n = pts.length / 2;
  for (let i = 0; i < n; i++) {
    const j = ((i + 1) % n) * 2;
    const da = (pts[i * 2 + axis] - edge) * dir;
    const db = (pts[j + axis] - edge) * dir;
    if (da >= 0) out.push(pts[i * 2], pts[i * 2 + 1]);
    if (da >= 0 !== db >= 0) {
      const t = da / (da - db);
      out.push(pts[i * 2] + (pts[j] - pts[i * 2]) * t, pts[i * 2 + 1] + (pts[j + 1] - pts[i * 2 + 1]) * t);
    }
  }
  return out;
}

/** Screen x of outline corner k (0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left) of a `width` wide screen. */
export function cornerX(k: number, width: number): number {
  return k === 1 || k === 2 ? width : 0;
}

/** Screen y of outline corner k of a `height` high screen. */
export function cornerY(k: number, height: number): number {
  return k >= 2 ? height : 0;
}

/** Minimap shade of a vision cell (vision.ts): none in sight, dim when explored but out of sight, dark when never
 *  seen. */
export const FOG_SHADE = { none: 0, dim: 1, dark: 2 } as const;

/** FOG_SHADE of a vision cell from its explored and visible flags. */
export function fogShade(explored: number, visible: number): number {
  if (visible) return FOG_SHADE.none;
  return explored ? FOG_SHADE.dim : FOG_SHADE.dark;
}

/** Terrain cell sampled for the territory tint: every second cell in each direction. */
export const TERR_STEP = 2;

export interface MapPing {
  x: number;
  z: number;
  /** time the ping was placed */
  t: number;
}

/** Live player pings, oldest first (life > cooldown, so a few at most). */
const pings: MapPing[] = [];
let lastPing = Number.NEGATIVE_INFINITY;

/** A player ping at (x, z) at time `now`: false (nothing placed) within PLAYER_PING.cooldown of the last one. */
export function pingPlace(x: number, z: number, now: number): boolean {
  if (now - lastPing < PLAYER_PING.cooldown) return false;
  lastPing = now;
  pings.push({ x, z, t: now });
  return true;
}

/** Player pings still alive at `now`, oldest first. */
export function pingList(now: number): readonly MapPing[] {
  while (pings.length && now - pings[0].t > PLAYER_PING.life) pings.shift();
  return pings;
}

export function pingsReset(): void {
  pings.length = 0;
  lastPing = Number.NEGATIVE_INFINITY;
}
