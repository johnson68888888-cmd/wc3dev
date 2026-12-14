// Edge arrows: for each live under-attack alert (alerts.ts) whose spot is off screen, an arrow on the screen edge
// pointing at it, fading with the ping's age. View only; a pool of DOM arrows.

import { ALERT } from '../data/event-fx.ts';
import { toScreen } from '../render/camera.ts';
import { G } from '../sim/game-state.ts';
import { alertPings } from './alerts.ts';

export interface EdgeArrow {
  x: number;
  y: number;
  /** radians, 0 = pointing right, clockwise (CSS rotate) */
  rot: number;
}

/** Arrow for the screen point (sx, sy) of a w × h viewport: null when on screen (inside `margin`), else the point
 *  where the ray from the centre to it meets the rect inset by `margin`, rotated outwards. `behind` (point behind
 *  the camera) mirrors the point through the centre, since projection flips it. */
export function edgeArrow(
  sx: number,
  sy: number,
  w: number,
  h: number,
  margin: number,
  behind = false,
): EdgeArrow | null {
  const cx = w / 2;
  const cy = h / 2;
  let dx = sx - cx;
  let dy = sy - cy;
  if (behind) {
    dx = cx - sx;
    dy = cy - sy;
  }
  const hx = cx - margin;
  const hy = cy - margin;
  if (!behind && Math.abs(dx) <= hx && Math.abs(dy) <= hy) return null;
  if (dx === 0 && dy === 0) dy = hy + 1;
  const k = Math.min(hx / Math.abs(dx || Number.MIN_VALUE), hy / Math.abs(dy || Number.MIN_VALUE));
  return { x: cx + dx * k, y: cy + dy * k, rot: Math.atan2(dy, dx) };
}

let layer: HTMLElement | null = null;
const pool: HTMLElement[] = [];
let shown = 0;

function arrow(i: number): HTMLElement {
  if (i === pool.length) {
    const el = document.createElement('span');
    el.className = 'ae';
    if (!layer) {
      layer = document.createElement('div');
      layer.id = 'alert-edge';
      layer.className = 'hud';
      document.body.insertBefore(layer, document.getElementById('hud'));
    }
    layer.append(el);
    pool.push(el);
  }
  return pool[i];
}

/** Per frame: one arrow per off-screen live alert, hidden when none. */
export function alertEdgeUpdate(): void {
  let n = 0;
  const pings = alertPings(G.time);
  for (let k = 0; k < pings.length; k++) {
    const p = pings[k];
    const [sx, sy, sz] = toScreen(p.x, 0, p.z);
    const a = edgeArrow(sx, sy, innerWidth, innerHeight, ALERT.edgeMargin, sz > 1);
    if (!a) continue;
    const el = arrow(n++);
    if (el.hidden) el.hidden = false;
    el.style.transform = `translate(${Math.round(a.x)}px, ${Math.round(a.y)}px) rotate(${a.rot}rad)`;
    el.style.opacity = `${Math.max(0, 1 - (G.time - p.t) / ALERT.life)}`;
  }
  for (let i = n; i < shown; i++) pool[i].hidden = true;
  shown = n;
}
