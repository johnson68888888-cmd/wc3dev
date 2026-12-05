// player controls: handlers for every action in data/bindings.ts (mouse, touch, keyboard) and the touch confirm bar.
// Mouse: left click selects, left drag box-selects, right click orders, middle drag rotates, wheel zooms.
// Touch: tap selects, drag pans, long press orders, two fingers pinch / twist / pan. While placing a building a drag
// moves the preview (walls: draws the line) and the confirm bar builds it.
import { clamp } from '@wc3dev/core';
import type { Gesture } from '@wc3dev/input';
import { V3 } from '@wc3dev/procgeo';
import { CAM, camFocus, groundAt, input, toScreen } from './camera.ts';
import { canvas } from './render.ts';
import { HALF } from './grid.ts';
import { BLD } from './buildings.ts';
import { BDEF, BUILD_ORDER, type BuildingDef } from './data/buildings.ts';
import type { UnitKey } from './data/units.ts';
import { SOL } from './units.ts';
import { fxMarker } from './unit-view.ts';
import { sel } from './selection.ts';
import { G } from './game-state.ts';
import { callWave, demolishSelected, repairSelected, setSpeed, trainSelected, upgradeSelected } from './hud/actions.ts';
import { hideTip, refresh, touchConfirm } from './hud/state.ts';
import { command } from './commands.ts';
import { quickLoad, quickSave } from './session.ts';
import {
  _gp,
  cancelPlace,
  clickSelect,
  commitPlace,
  place,
  placeCommit,
  placeUpdate,
  selectNone,
  startPlace,
} from './place.ts';

const _ta = new V3();
const _tb = new V3();
const isTouch = (g: Gesture): boolean => g.trigger.startsWith('touch');
/** Wraps a handler so it only runs during a game. */
const live =
  (f: (g: Gesture) => void) =>
  (g: Gesture): void => {
    if (G.started) f(g);
  };

// keep the ground point under screen point (sx0, sy0) under (sx1, sy1)
function dragGround(sx0: number, sy0: number, sx1: number, sy1: number): void {
  if (!groundAt(sx0, sy0, _ta) || !groundAt(sx1, sy1, _tb)) return;
  CAM.tx = clamp(CAM.tx + _ta.x - _tb.x, -96, 96);
  CAM.tz = clamp(CAM.tz + _ta.z - _tb.z, -96, 96);
}
function setCursor(x: number, y: number): void {
  input.pointer.x = x;
  input.pointer.y = y;
}
function wallAnchor(x: number, y: number): void {
  if (groundAt(x, y, _gp)) place.drag = [Math.floor(_gp.x + HALF), Math.floor(_gp.z + HALF)];
}

function point(g: Gesture): void {
  canvas.focus();
  if (isTouch(g)) hideTip();
  if (!G.started || !place.key) return;
  const def: BuildingDef = BDEF[place.key];
  const wall = def.wall;
  if (isTouch(g)) {
    // the preview jumps to the finger; the confirm bar builds it
    setCursor(g.x, g.y);
    if (wall) wallAnchor(g.x, g.y);
  } else if (wall) wallAnchor(g.x, g.y);
  else {
    placeUpdate();
    placeCommit();
    g.stop();
  }
}

function select(g: Gesture): void {
  if (place.key) {
    if (isTouch(g)) setCursor(g.x0, g.y0);
    else if (place.drag) commitPlace();
    return;
  }
  clickSelect(g.x0, g.y0, g.shift);
  refresh();
}

function boxSelect(g: Gesture): void {
  if (place.key) {
    if (g.phase === 'end' && place.drag) commitPlace();
    return;
  }
  const box = document.getElementById('box') as HTMLElement;
  const x0 = Math.min(g.x0, g.x);
  const y0 = Math.min(g.y0, g.y);
  const x1 = Math.max(g.x0, g.x);
  const y1 = Math.max(g.y0, g.y);
  if (g.phase !== 'end') {
    box.hidden = false;
    Object.assign(box.style, { left: `${x0}px`, top: `${y0}px`, width: `${x1 - x0}px`, height: `${y1 - y0}px` });
    return;
  }
  box.hidden = true;
  if (!g.shift) selectNone();
  for (const s of SOL) {
    if (!s.alive) continue;
    const [sx, sy] = toScreen(s.x, 1, s.z);
    if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) sel.units.add(s);
  }
  sel.b = null;
  refresh();
}

function order(g: Gesture): void {
  if (place.key) {
    if (!isTouch(g)) cancelPlace();
    return;
  }
  if (!groundAt(g.x0, g.y0, _gp)) return;
  if (sel.units.size) command({ t: 'order', ids: [...sel.units].map((s) => s.id), x: _gp.x, z: _gp.z });
  else if (sel.b && sel.b.def.key === 'barracks') command({ t: 'rally', id: sel.b.id, x: _gp.x, z: _gp.z });
  else {
    // touch, nothing selected: long press on a building selects it
    if (isTouch(g)) {
      clickSelect(g.x0, g.y0, false);
      refresh();
    }
    return;
  }
  fxMarker(_gp.x, _gp.z);
  if (isTouch(g)) navigator.vibrate?.(15);
}

function pan(g: Gesture): void {
  CAM.orbit = false;
  if (place.key && !g.afterPinch) setCursor(g.x, g.y);
  else dragGround(g.px, g.py, g.x, g.y);
}

function pinch(g: Gesture): void {
  CAM.orbit = false;
  CAM.tdist = clamp(CAM.tdist / g.scale, 14, 110);
  CAM.tyaw += g.rotate;
  dragGround(g.px, g.py, g.x, g.y);
}

let lastSpeed = 1;
function togglePause(): void {
  if (G.speed !== 0) lastSpeed = G.speed;
  setSpeed(G.speed === 0 ? lastSpeed : 0);
}

function train(kind: UnitKey): void {
  if (sel.b?.def.key === 'barracks') trainSelected(kind);
}

function focusSelection(): void {
  if (!sel.units.size) return;
  let x = 0;
  let z = 0;
  for (const s of sel.units) {
    x += s.x;
    z += s.z;
  }
  camFocus(x / sel.units.size, z / sel.units.size);
}

input.on({
  point,
  select: live(select),
  boxSelect: live(boxSelect),
  order: live(order),
  pan: live(pan),
  pinch: live(pinch),
  rotate: live((g) => {
    CAM.tyaw -= (g.x - g.px) * 0.006;
    CAM.rotating = g.phase !== 'end';
  }),
  zoom: (g) => {
    CAM.tdist = clamp(CAM.tdist * 1.12 ** (g.wheel / 100), 14, 110);
  },
  build: live((g) => startPlaceKey(g.trigger)),
  cancel: live(() => (place.key ? cancelPlace() : selectNone())),
  demolish: live(demolishSelected),
  trainRanger: live(() => train('ranger')),
  trainSniper: live(() => train('sniper')),
  repair: live(repairSelected),
  upgrade: live(upgradeSelected),
  callWave: live(callWave),
  pause: live(togglePause),
  quickSave: live(() => quickSave()),
  quickLoad: () => quickLoad(),
  home: live(() => {
    const cc = BLD.find((b) => b.alive && b.def.key === 'cc');
    if (cc) camFocus(cc.x, cc.z);
  }),
  focusSelection: live(focusSelection),
});

// 'key:Digit3' -> BUILD_ORDER[2]
function startPlaceKey(trigger: string): void {
  const key = BUILD_ORDER[Number(trigger.slice(-1)) - 1];
  if (key) startPlace(key);
}

let shownTouch: boolean | null = null;
/** Per frame: body.touch class (touch-only help texts) and the touch confirm bar. */
export function controlsUiUpdate(): void {
  const touch = input.pointer.touch;
  if (shownTouch !== touch) {
    shownTouch = touch;
    document.body.classList.toggle('touch', touch);
  }
  confirmBarUpdate(touch && !!place.key);
}
/** Touch confirm bar while placing; a new signal value only when what it shows changed. */
function confirmBarUpdate(show: boolean): void {
  const c = touchConfirm.value;
  if (!show) {
    if (c) touchConfirm.value = null;
    return;
  }
  const fps = place.fps;
  let n = fps.length > 1 ? 0 : -1;
  if (n === 0) for (const f of fps) n += f.ok ? 1 : 0;
  if (!c || c.ok !== place.ok || c.n !== n) touchConfirm.value = { ok: place.ok, n };
}
