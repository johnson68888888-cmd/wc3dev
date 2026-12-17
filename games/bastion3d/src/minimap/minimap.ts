// Minimap: terrain base image, territory, buildings, zombies, soldiers, fog of war and the camera view; click to look /
// order. Drawn at one canvas pixel per device pixel (HUD zoom × pixel density), so markers and lines stay sharp; the
// terrain and the fog are scaled up smoothly.

import { createInput, type Gesture } from '@wc3dev/input';
import { V3 } from '@wc3dev/procgeo';
import { Snd } from '../audio/sound.ts';
import { MINIMAP_BINDINGS } from '../data/bindings.ts';
import { HUD, MINIMAP as MM } from '../data/view.ts';
import { fxMarker } from '../fx/order-marker.ts';
import { orderSelected, resumeIfPaused, takeAim } from '../hud/actions.ts';
import { aimedAt } from '../hud/hero-actions.ts';
import { menuOpen, msg } from '../hud/state.ts';
import { uiZoom } from '../hud/ui-zoom.ts';
import { CAM, camFocus, groundAt } from '../render/camera.ts';
import { G } from '../sim/game-state.ts';
import { CAMP, gBlock, gLevel, HALF, MAP, N } from '../world/grid.ts';
import { terrainImage } from '../world/terrain-image.ts';
import { drawCamps, drawSites } from './minimap-camps.ts';
import {
  drawAlerts,
  drawBuildings,
  drawFire,
  drawFog,
  drawTerritory,
  drawUnits,
  fogCache,
  fogForget,
  territoryCache,
  territoryForget,
} from './minimap-draw.ts';
import { cornerX, cornerY, miniToWorld, pingPlace, viewCorner, viewOutline, worldToMini } from './minimap-logic.ts';

const newCanvas = (): HTMLCanvasElement => document.createElement('canvas');
const base = document.createElement('canvas');
const territory = territoryCache();
const fog = fogCache();
let mini: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;
/** minimap HUD px per world unit (marker sizes and line widths are in HUD px; the canvas transform maps them) */
let scale = 1;
let wait = 0;
/** World x or z to minimap HUD px. */
const px = (w: number): number => worldToMini(w, N, scale);

/** Hooks the minimap canvas (rendered by the HUD) to drawing and input. */
export function minimapInit(canvas: HTMLCanvasElement): void {
  mini = canvas;
  ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const at = { x: 0, z: 0 };
  const toWorld = (g: Gesture): typeof at => {
    return miniToWorld(g.x, g.y, mini.getBoundingClientRect(), N, at);
  };
  createInput(mini, MINIMAP_BINDINGS).on({
    look: (g) => {
      toWorld(g);
      const kind = g.phase === 'once' ? takeAim() : null;
      if (kind) {
        if (aimedAt(kind, at.x, at.z)) resumeIfPaused();
      } else camFocus(at.x, at.z);
    },
    order: (g) => {
      toWorld(g);
      if (!takeAim() && orderSelected('move', at.x, at.z)) resumeIfPaused();
    },
    ping: (g) => {
      toWorld(g);
      if (!pingPlace(at.x, at.z, G.time)) return;
      fxMarker(at.x, at.z);
      Snd.alert();
      msg('你发出了信号', 'good', at);
    },
  });
}

/** Terrain layer (trees, water, cliffs, open ground lighter per level); redraw after a new map. */
export function minimapBase(): void {
  base.width = base.height = N;
  const c = base.getContext('2d') as CanvasRenderingContext2D;
  c.putImageData(terrainImage(gBlock, gLevel, N, MAP, CAMP.x + HALF, CAMP.z + HALF), 0, 0);
  territoryForget(territory);
  fogForget(fog);
}

/** Forces the next minimapUpdate() to redraw at once (entering a game or loading a save). */
export function minimapDirty(): void {
  wait = 0;
}

export function minimapUpdate(dt: number): void {
  if (!ctx || menuOpen.value || G.over) return;
  wait -= dt;
  if (wait > 0) return;
  wait = MM.redraw;
  const side = HUD.miniPx;
  const k = backingScale(side);
  scale = side / N;
  ctx.setTransform(k, 0, 0, k, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(base, 0, 0, side, side);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  drawTerritory(ctx, territory, mini.width, newCanvas);
  ctx.setTransform(k, 0, 0, k, 0, 0);
  drawBuildings(ctx, scale);
  drawFire(ctx, scale);
  drawUnits(ctx, scale);
  drawFog(ctx, fog, side, newCanvas);
  drawCamps(ctx, scale);
  drawSites(ctx, scale);
  drawAlerts(ctx, scale);
  drawView();
}

/** Sizes the canvas to one pixel per device pixel of its `side` HUD px (HUD zoom × pixel density); returns canvas
 *  pixels per HUD px. Resizing clears the canvas, so it happens only when the zoom or the screen changed. */
function backingScale(side: number): number {
  const px = Math.max(side, Math.round(side * uiZoom() * devicePixelRatio));
  if (mini.width !== px) mini.width = mini.height = px;
  return px / side;
}

const corners = [new V3(), new V3(), new V3(), new V3()];
/** Camera pose and window size the cached corners were cast for (NaN until the first cast). */
const seen = { tx: Number.NaN, tz: 0, dist: 0, yaw: 0, w: 0, h: 0 };
let cornersOk = false;
/** Re-casts the four screen-corner rays only when the camera or window moved since the last cast. */
function castCorners(): boolean {
  const { tx, tz, dist, yaw } = CAM;
  if (
    seen.tx === tx &&
    seen.tz === tz &&
    seen.dist === dist &&
    seen.yaw === yaw &&
    seen.w === innerWidth &&
    seen.h === innerHeight
  ) {
    return cornersOk;
  }
  Object.assign(seen, { tx, tz, dist, yaw, w: innerWidth, h: innerHeight });
  cornersOk = true;
  for (let k = 0; k < 4 && cornersOk; k++) {
    cornersOk = groundAt(cornerX(k, innerWidth), cornerY(k, innerHeight), corners[k]) !== null;
  }
  return cornersOk;
}
const xs = [0, 0, 0, 0];
const ys = [0, 0, 0, 0];
/** Outline of the ground the camera sees, bone over a dark line, kept inside the map (skipped when a screen corner
 *  looks above the horizon). */
function drawView(): void {
  if (!castCorners()) return;
  for (let k = 0; k < 4; k++) {
    xs[k] = px(viewCorner(corners[k].x));
    ys[k] = px(viewCorner(corners[k].z));
  }
  const pts = viewOutline(xs, ys, HUD.miniPx, MM.viewShadeW / 2);
  if (!pts.length) return;
  ctx.beginPath();
  ctx.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = MM.viewShade;
  ctx.lineWidth = MM.viewShadeW;
  ctx.stroke();
  ctx.strokeStyle = MM.view;
  ctx.lineWidth = 1;
  ctx.stroke();
}
