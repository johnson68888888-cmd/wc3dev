// Minimap: terrain base image, territory, buildings, zombies, soldiers, fog of war and the camera view; click to look /
// order.

import { createInput, type Gesture } from '@wc3dev/input';
import { V3 } from '@wc3dev/procgeo';
import { CAM, camFocus, groundAt } from './camera.ts';
import { MINIMAP_BINDINGS } from './data/bindings.ts';
import { MINIMAP as MM } from './data/view.ts';
import { G } from './game-state.ts';
import { gBlock, gLevel, MAP, N } from './grid.ts';
import { orderSelected, resumeIfPaused, takeAim } from './hud/actions.ts';
import { aimedAt } from './hud/hero-actions.ts';
import { menuOpen, msg } from './hud/state.ts';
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
import { cornerX, cornerY, miniToWorld, pingPlace, viewCorner, worldToMini } from './minimap-logic.ts';
import { fxMarker } from './order-marker.ts';
import { Snd } from './sound.ts';
import { terrainImage } from './terrain-image.ts';

const newCanvas = (): HTMLCanvasElement => document.createElement('canvas');
const base = document.createElement('canvas');
const territory = territoryCache();
const fog = fogCache();
let mini: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;
/** minimap pixels per world unit */
let scale = 1;
let wait = 0;
/** World x or z to minimap pixels. */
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
  c.putImageData(terrainImage(gBlock, gLevel, N, MAP.biome === 'snow'), 0, 0);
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
  scale = mini.width / N;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0, mini.width, mini.height);
  drawTerritory(ctx, territory, mini.width, newCanvas);
  drawBuildings(ctx, scale);
  drawFire(ctx, scale);
  drawUnits(ctx, scale);
  drawFog(ctx, fog, mini.width, newCanvas);
  drawAlerts(ctx, scale);
  drawView();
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
/** Outline of the ground the camera sees (skipped when a screen corner looks above the horizon). */
function drawView(): void {
  if (!castCorners()) return;
  ctx.strokeStyle = MM.view;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const X = px(viewCorner(corners[k].x));
    const Y = px(viewCorner(corners[k].z));
    if (k) ctx.lineTo(X, Y);
    else ctx.moveTo(X, Y);
  }
  ctx.closePath();
  ctx.stroke();
}
