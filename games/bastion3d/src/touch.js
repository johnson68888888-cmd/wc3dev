// touch controls (phones / tablets).
// One finger: tap selects, drag pans the map, long press orders selected soldiers (attack-move) or sets the barracks rally point.
// Two fingers: pinch zooms, twist rotates, drag pans. While placing a building, a drag moves the preview (walls: draws the
// line) and the confirm bar commits it.
import './input.js'; // legacy: keeps the old file evaluation order until sim / render are split (migration step 3)
import { angDiff, clamp } from '@wc3dev/core';
import { V3 } from '@wc3dev/procgeo';
import { CAM, canvas, groundAt, MOUSE } from './render.js';
import { HALF } from './world.js';
import { BDEF } from './buildings.js';
import { fxMarker, sel, uOrder } from './units.js';
import { G } from './game.js';
import { $, hideTip, invalidateSel } from './ui.js';
import { _gp, cancelPlace, clickSelect, place, placeCommit, placeUpdate } from './input.js';
export const TOUCH = { on: matchMedia('(pointer: coarse)').matches, g: null, lpT: 0 };
const LONG_MS = 450,
  TAP_PX = 12;
const _ta = new V3(),
  _tb = new V3();
function touchMode(on) {
  if (TOUCH.on === on) return;
  TOUCH.on = on;
  document.body.classList.toggle('touch', on);
  invalidateSel();
}
document.body.classList.toggle('touch', TOUCH.on);
addEventListener(
  'mousemove',
  (e) => {
    if (TOUCH.on && !e.sourceCapabilities?.firesTouchEvents && e.movementX ** 2 + e.movementY ** 2 > 4)
      touchMode(false);
  },
  { passive: true },
);

// keep the ground point under screen point (sx0, sy0) under (sx1, sy1)
function dragGround(sx0, sy0, sx1, sy1) {
  if (!groundAt(sx0, sy0, _ta) || !groundAt(sx1, sy1, _tb)) return;
  CAM.tx = clamp(CAM.tx + _ta.x - _tb.x, -96, 96);
  CAM.tz = clamp(CAM.tz + _ta.z - _tb.z, -96, 96);
}
function touchPts(e) {
  return [...e.touches].map((t) => ({ id: t.identifier, x: t.clientX, y: t.clientY }));
}

canvas.addEventListener(
  'touchstart',
  (e) => {
    e.preventDefault();
    touchMode(true);
    hideTip();
    if (!G.started) return;
    CAM.orbit = false;
    const p = touchPts(e);
    clearTimeout(TOUCH.lpT);
    if (p.length === 1) {
      const t = p[0];
      TOUCH.g = { mode: 'pending', x0: t.x, y0: t.y, x: t.x, y: t.y, t0: performance.now() };
      if (place.key) {
        // the preview jumps to the finger
        MOUSE.x = t.x;
        MOUSE.y = t.y;
        if (BDEF[place.key].wall && groundAt(t.x, t.y, _gp)) {
          place.drag = [Math.floor(_gp.x + HALF), Math.floor(_gp.z + HALF)];
          TOUCH.g.mode = 'place';
        }
      } else TOUCH.lpT = setTimeout(touchLongPress, LONG_MS);
    } else if (p.length >= 2) {
      const [a, b] = p;
      TOUCH.g = {
        mode: 'pinch',
        d0: Math.hypot(b.x - a.x, b.y - a.y) || 1,
        a0: Math.atan2(b.y - a.y, b.x - a.x),
        dist0: CAM.tdist,
        yaw0: CAM.tyaw,
        mx: (a.x + b.x) / 2,
        my: (a.y + b.y) / 2,
      };
    }
  },
  { passive: false },
);

canvas.addEventListener(
  'touchmove',
  (e) => {
    e.preventDefault();
    const g = TOUCH.g;
    if (!g || !G.started) return;
    const p = touchPts(e);
    if (g.mode === 'pinch' && p.length >= 2) {
      const [a, b] = p,
        d = Math.hypot(b.x - a.x, b.y - a.y) || 1,
        ang = Math.atan2(b.y - a.y, b.x - a.x),
        mx = (a.x + b.x) / 2,
        my = (a.y + b.y) / 2;
      CAM.tdist = clamp((g.dist0 * g.d0) / d, 14, 110);
      CAM.tyaw = g.yaw0 + angDiff(g.a0, ang);
      dragGround(g.mx, g.my, mx, my);
      g.mx = mx;
      g.my = my;
      return;
    }
    if (p.length !== 1) return;
    const t = p[0];
    if (g.mode === 'pending' && Math.hypot(t.x - g.x0, t.y - g.y0) > TAP_PX) {
      clearTimeout(TOUCH.lpT);
      g.mode = place.key ? 'place' : 'pan';
    }
    if (g.mode === 'place') {
      MOUSE.x = t.x;
      MOUSE.y = t.y;
    } else if (g.mode === 'pan') dragGround(g.x, g.y, t.x, t.y);
    g.x = t.x;
    g.y = t.y;
  },
  { passive: false },
);

function touchEnd(e) {
  e.preventDefault();
  clearTimeout(TOUCH.lpT);
  const g = TOUCH.g;
  if (!g) return;
  if (e.touches.length) {
    // pinch -> one finger left: continue as a pan from there
    if (g.mode === 'pinch') {
      const t = e.touches[0];
      TOUCH.g = { mode: 'pan', x0: t.clientX, y0: t.clientY, x: t.clientX, y: t.clientY, t0: 0 };
    }
    return;
  }
  TOUCH.g = null;
  if (!G.started || g.mode !== 'pending') return;
  // tap
  if (place.key) {
    MOUSE.x = g.x0;
    MOUSE.y = g.y0;
    return;
  } // preview moves there; confirm bar builds it
  clickSelect(g.x0, g.y0, false);
  invalidateSel();
}
canvas.addEventListener('touchend', touchEnd, { passive: false });
canvas.addEventListener(
  'touchcancel',
  (e) => {
    clearTimeout(TOUCH.lpT);
    TOUCH.g = null;
  },
  { passive: false },
);

function touchLongPress() {
  const g = TOUCH.g;
  if (!g || g.mode !== 'pending') return;
  g.mode = 'done';
  if (!groundAt(g.x0, g.y0, _gp)) return;
  if (sel.units.size) {
    uOrder(sel.units, _gp.x, _gp.z);
    fxMarker(_gp.x, _gp.z);
  } else if (sel.b && sel.b.def.key === 'barracks') {
    sel.b.rally = [_gp.x, _gp.z];
    fxMarker(_gp.x, _gp.z);
  } else {
    // nothing selected: long press on a building selects it, else nothing
    clickSelect(g.x0, g.y0, false);
    invalidateSel();
    return;
  }
  if (navigator.vibrate) navigator.vibrate(15);
}

// confirm bar while placing
const tconf = $('tconf');
$('t-ok').addEventListener('click', () => {
  if (!place.key) return;
  placeUpdate();
  placeCommit();
  place.drag = null;
  canvas.focus();
});
$('t-no').addEventListener('click', () => {
  cancelPlace();
  canvas.focus();
});
export function touchUiUpdate() {
  const show = TOUCH.on && !!place.key;
  if (tconf.hidden === show) tconf.hidden = !show;
  if (show) {
    const ok = $('t-ok');
    ok.disabled = !place.ok;
    ok.textContent = place.fps && place.fps.length > 1 ? `建造 ×${place.fps.filter((f) => f.ok).length}` : '建造';
  }
}
