// Minimap: terrain base image, territory, buildings, zombies, soldiers and the camera view; click to look / order.

import { TAU } from '@wc3dev/core';
import { createInput, type Gesture } from '@wc3dev/input';
import { V3 } from '@wc3dev/procgeo';
import { type AlertPing, alertPings, pingPhase } from './alerts.ts';
import { bossIndex } from './boss.ts';
import { BLD } from './buildings.ts';
import { camFocus, groundAt } from './camera.ts';
import { MINIMAP_BINDINGS } from './data/bindings.ts';
import { MINIMAP as MM } from './data/view.ts';
import { ZTYPE } from './data/zombies.ts';
import { G } from './game-state.ts';
import { gBlock, gLevel, MAP, N, terrData } from './grid.ts';
import { orderSelected, takeAim } from './hud/actions.ts';
import { aimedAt } from './hud/hero-actions.ts';
import { msg } from './hud/state.ts';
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
  TERR_STEP,
  viewCorner,
  worldToMini,
} from './minimap-logic.ts';
import { fxMarker } from './order-marker.ts';
import { Snd } from './sound.ts';
import { terrainImage } from './terrain-image.ts';
import { SOL } from './units.ts';
import { Z, ZSTATE } from './zombies.ts';

const base = document.createElement('canvas');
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
      if (kind) aimedAt(kind, at.x, at.z);
      else camFocus(at.x, at.z);
    },
    order: (g) => {
      toWorld(g);
      if (!takeAim()) orderSelected('move', at.x, at.z);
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
}

export function minimapUpdate(dt: number): void {
  wait -= dt;
  if (wait > 0 || !ctx) return;
  wait = MM.redraw;
  scale = mini.width / N;
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(base, 0, 0, mini.width, mini.height);
  drawTerritory();
  drawBuildings();
  drawUnits();
  drawAlerts();
  drawView();
}

function drawTerritory(): void {
  ctx.fillStyle = MM.territory;
  for (let iz = 0; iz < N; iz += TERR_STEP)
    for (let ix = 0; ix < N; ix += TERR_STEP)
      if (terrData[iz * N + ix]) ctx.fillRect(ix * scale, iz * scale, scale * TERR_STEP, scale * TERR_STEP);
}

function drawBuildings(): void {
  for (const b of BLD) {
    if (!b.alive) continue;
    const s = buildingMarkerSize(b.def.w, scale);
    ctx.fillStyle = buildingColor(b.def.key, !!b.def.wall);
    ctx.fillRect(markerStart(b.x, s, N, scale), markerStart(b.z, s, N, scale), s, s);
  }
}

/** One pass per colour: a canvas fillStyle write parses the colour, too slow per zombie in a horde. */
function drawUnits(): void {
  drawZombies(MM.zombie, false);
  drawZombies(MM.dormant, true);
  ctx.fillStyle = MM.soldier;
  const s = MM.soldierSize;
  for (const u of SOL) if (u.alive) ctx.fillRect(px(u.x) - s / 2, px(u.z) - s / 2, s, s);
  drawCamps();
  const b = bossIndex();
  if (b < 0 || Z.state[b] === ZSTATE.dying) return;
  ctx.fillStyle = MM.boss;
  ctx.fillRect(px(Z.x[b]) - MM.bossSize / 2, px(Z.z[b]) - MM.bossSize / 2, MM.bossSize, MM.bossSize);
}

/** Under-attack pings (red) and the player's own (blue): rings growing from the spot, repeating while they live. */
function drawAlerts(): void {
  drawRings(alertPings(G.time), MM.alert);
  drawRings(pingList(G.time), MM.ping);
}

function drawRings(list: readonly AlertPing[], colour: string): void {
  ctx.strokeStyle = colour;
  ctx.lineWidth = 1.5;
  for (const p of list) {
    ctx.beginPath();
    ctx.arc(px(p.x), px(p.z), MM.alertR * (0.3 + pingPhase(G.time - p.t)), 0, TAU);
    ctx.stroke();
  }
}

/** Uncleared neutral camps as rings, items on the ground as dots. */
function drawCamps(): void {
  ctx.strokeStyle = MM.camp;
  ctx.lineWidth = 1;
  for (const c of G.camps) {
    if (!campVisible(c.left)) continue;
    ctx.beginPath();
    ctx.arc(px(c.x), px(c.z), MM.campR, 0, TAU);
    ctx.stroke();
  }
  ctx.fillStyle = MM.loot;
  const s = MM.lootSize;
  for (const l of G.loot.drops) ctx.fillRect(px(l.x) - s / 2, px(l.z) - s / 2, s, s);
}

function drawZombies(style: string, dormant: boolean): void {
  ctx.fillStyle = style;
  const s = MM.zombieSize;
  for (let i = 0; i < Z.n; i++) {
    const st = Z.state[i];
    if (st === ZSTATE.dying || (st === ZSTATE.dormant) !== dormant || Z.type[i] === ZTYPE.boss) continue;
    ctx.fillRect(px(Z.x[i]) - s / 2, px(Z.z[i]) - s / 2, s, s);
  }
}

const corners = [new V3(), new V3(), new V3(), new V3()];
/** Outline of the ground the camera sees (skipped when a screen corner looks above the horizon). */
function drawView(): void {
  for (let k = 0; k < 4; k++) {
    if (!groundAt(cornerX(k, innerWidth), cornerY(k, innerHeight), corners[k])) return;
  }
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
