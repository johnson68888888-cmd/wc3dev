// Minimap: terrain base image, territory, buildings, zombies, soldiers and the camera view; click to look / order.

import { clamp } from '@wc3dev/core';
import { createInput, type Gesture } from '@wc3dev/input';
import { V3 } from '@wc3dev/procgeo';
import { BLD } from './buildings.ts';
import { camFocus, groundAt } from './camera.ts';
import { command } from './commands.ts';
import { MINIMAP_BINDINGS } from './data/bindings.ts';
import { MINIMAP as MM } from './data/view.ts';
import { ZTYPE } from './data/zombies.ts';
import { CELL, gBlock, HALF, N, NN, terrData } from './grid.ts';
import { sel } from './selection.ts';
import { fxMarker } from './unit-view.ts';
import { SOL } from './units.ts';
import { Z, ZSTATE } from './zombies.ts';

const base = document.createElement('canvas');
base.width = base.height = N;
let mini: HTMLCanvasElement;
let ctx: CanvasRenderingContext2D;
/** minimap pixels per world unit */
let scale = 1;
let wait = 0;
/** World x or z to minimap pixels. */
const px = (w: number): number => (w + HALF) * scale;

/** Hooks the minimap canvas (rendered by the HUD) to drawing and input. */
export function minimapInit(canvas: HTMLCanvasElement): void {
  mini = canvas;
  ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  scale = canvas.width / N;
  const at = { x: 0, z: 0 };
  const toWorld = (g: Gesture): typeof at => {
    const r = mini.getBoundingClientRect();
    at.x = ((g.x - r.left) / r.width) * N - HALF;
    at.z = ((g.y - r.top) / r.height) * N - HALF;
    return at;
  };
  createInput(mini, MINIMAP_BINDINGS).on({
    look: (g) => {
      toWorld(g);
      camFocus(at.x, at.z);
    },
    order: (g) => {
      if (!sel.units.size) return;
      toWorld(g);
      const ids = [...sel.units].map((s) => s.id);
      if (!command({ t: 'order', ids, x: at.x, z: at.z })) fxMarker(at.x, at.z);
    },
  });
}

/** Terrain layer (trees vs open ground); redraw after a new map. */
export function minimapBase(): void {
  const c = base.getContext('2d') as CanvasRenderingContext2D;
  const img = c.createImageData(N, N);
  for (let i = 0; i < NN; i++) {
    const tree = gBlock[i] === CELL.tree;
    const k = i * 4;
    const rgb = tree ? MM.tree : MM.open;
    img.data[k] = rgb[0];
    img.data[k + 1] = rgb[1];
    img.data[k + 2] = rgb[2];
    img.data[k + 3] = 255;
  }
  c.putImageData(img, 0, 0);
}

export function minimapUpdate(dt: number): void {
  wait -= dt;
  if (wait > 0 || !ctx) return;
  wait = MM.redraw;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0, mini.width, mini.height);
  drawTerritory();
  drawBuildings();
  drawUnits();
  drawView();
}

function drawTerritory(): void {
  ctx.fillStyle = MM.territory;
  for (let iz = 0; iz < N; iz += 2)
    for (let ix = 0; ix < N; ix += 2)
      if (terrData[iz * N + ix]) ctx.fillRect(ix * scale, iz * scale, scale * 2, scale * 2);
}

function buildingColor(key: string, wall: boolean): string {
  if (wall) return key === 'wall' ? MM.woodWall : MM.stoneWall;
  return key === 'cc' ? MM.cc : MM.building;
}

function drawBuildings(): void {
  for (const b of BLD) {
    if (!b.alive) continue;
    const w = b.def.w * scale;
    const s = Math.max(w, MM.buildingMin);
    ctx.fillStyle = buildingColor(b.def.key, !!b.def.wall);
    ctx.fillRect(px(b.x) - w / 2, px(b.z) - w / 2, s, s);
  }
}

function drawUnits(): void {
  for (let i = 0; i < Z.n; i++) {
    if (Z.state[i] === ZSTATE.dying) continue;
    const boss = Z.type[i] === ZTYPE.boss;
    ctx.fillStyle = boss ? MM.boss : Z.state[i] === ZSTATE.dormant ? MM.dormant : MM.zombie;
    const s = boss ? MM.bossSize : MM.zombieSize;
    ctx.fillRect(px(Z.x[i]) - s / 2, px(Z.z[i]) - s / 2, s, s);
  }
  ctx.fillStyle = MM.soldier;
  const s = MM.soldierSize;
  for (const u of SOL) if (u.alive) ctx.fillRect(px(u.x) - s / 2, px(u.z) - s / 2, s, s);
}

const corners = [new V3(), new V3(), new V3(), new V3()];
/** Outline of the ground the camera sees (skipped when a screen corner looks above the horizon). */
function drawView(): void {
  for (let k = 0; k < 4; k++) {
    const sx = k === 1 || k === 2 ? innerWidth : 0;
    const sy = k >= 2 ? innerHeight : 0;
    if (!groundAt(sx, sy, corners[k])) return;
  }
  ctx.strokeStyle = MM.view;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let k = 0; k < 4; k++) {
    const X = px(clamp(corners[k].x, -MM.viewClamp, MM.viewClamp));
    const Y = px(clamp(corners[k].z, -MM.viewClamp, MM.viewClamp));
    if (k) ctx.lineTo(X, Y);
    else ctx.moveTo(X, Y);
  }
  ctx.closePath();
  ctx.stroke();
}
