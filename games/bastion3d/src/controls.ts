// player controls: handlers for every action in data/bindings.ts (mouse, touch, keyboard) and the touch confirm bar.
// Mouse: left click selects (or gives an aimed order), left drag box-selects, right click orders, middle drag rotates,
// wheel zooms.
// Touch: tap selects, drag pans, long press orders, two fingers pinch / twist / pan. While placing a building a drag
// draws the line (walls) or row (other buildings) and the confirm bar builds it.
import type { Gesture } from '@wc3dev/input';
import { V3 } from '@wc3dev/procgeo';
import { newestAlert } from './alerts.ts';
import { BLD } from './buildings.ts';
import { CAM, camFocus, camPan, camZoomTo, groundAt, input } from './camera.ts';
import { type CursorHit, type CursorMode, type CursorState, cursorApply, cursorFor } from './cursor.ts';
import { BUILD_ORDER } from './data/buildings.ts';
import { SKILL } from './data/skills.ts';
import { CAMERA } from './data/view.ts';
import { G, heroKindDef } from './game-state.ts';
import { HALF } from './grid.ts';
import { castCheck } from './hero-skills.ts';
import {
  callWave,
  cancelLastQueued,
  closeBuildMenu,
  cycleSubgroup,
  demolishSelected,
  focusSelection,
  giveOrder,
  openBuildMenu,
  recallGroup,
  repairSelected,
  setSpeed,
  storeGroup,
  takeAim,
  trainSelected,
  upgradeSelected,
} from './hud/actions.ts';
import { selHeroAny, skillKey, toggleLearnMenu } from './hud/hero-actions.ts';
import { cancelDrag, dragging } from './hud/inv-drag.ts';
import { toggleMsgLog } from './hud/msg-log.tsx';
import { aim, buildMenu, hideTip, learnMenu, msgLogOpen, refresh, SESSION, selBox, touchConfirm } from './hud/state.ts';
import { BINDINGS } from './keymap.ts';
import { aimedOrder, smartOrder } from './order-input.ts';
import { buildingAt, clickSelect, dropAt, selectInRect, selectNone, soldierAt, zombieHover } from './picking.ts';
import { _gp, buildableCount, cancelPlace, commitPlace, place, startPlace } from './place.ts';
import { PREFS } from './prefs.ts';
import { canvas } from './render.ts';
import { ccSelected, mainBuilding, sel } from './selection.ts';
import { quickLoad, quickSave } from './session.ts';
import { stepSpeed } from './speed.ts';

const _ta = new V3();
const _tb = new V3();
const isTouch = (g: Gesture): boolean => g.trigger.startsWith('touch');
/** Wraps a handler so it only runs during a game. */
const live =
  (f: (g: Gesture) => void) =>
  (g: Gesture): void => {
    if (SESSION.started) f(g);
  };

// keep the ground point under screen point (sx0, sy0) under (sx1, sy1)
function dragGround(sx0: number, sy0: number, sx1: number, sy1: number): void {
  if (!groundAt(sx0, sy0, _ta) || !groundAt(sx1, sy1, _tb)) return;
  camPan(_ta.x - _tb.x, _ta.z - _tb.z);
}
function setCursor(x: number, y: number): void {
  input.pointer.x = x;
  input.pointer.y = y;
}
/** Every placement starts a drag at the press: a click builds one, a drag a line (walls) or a row (others). */
function dragAnchor(x: number, y: number): void {
  if (groundAt(x, y, _gp)) place.drag = [Math.floor(_gp.x + HALF), Math.floor(_gp.z + HALF)];
}

function point(g: Gesture): void {
  canvas.focus();
  if (isTouch(g)) hideTip();
  if (!SESSION.started || !place.key) return;
  // touch: the preview jumps to the finger; the confirm bar builds it
  if (isTouch(g)) setCursor(g.x, g.y);
  dragAnchor(g.x, g.y);
}

function select(g: Gesture): void {
  if (place.key) {
    if (isTouch(g)) setCursor(g.x0, g.y0);
    else if (place.drag) commitPlace();
    return;
  }
  if (!aimedOrder(g.x0, g.y0)) clickSelect(g.x0, g.y0, g.shift, g.taps);
  refresh();
}

function boxSelect(g: Gesture): void {
  if (place.key) {
    if (g.phase === 'end' && place.drag) commitPlace();
    return;
  }
  // aiming: a small slip of the mouse still gives the order where the press began
  if (aim.value) {
    if (g.phase === 'end') aimedOrder(g.x0, g.y0);
    return;
  }
  const x0 = Math.min(g.x0, g.x);
  const y0 = Math.min(g.y0, g.y);
  const x1 = Math.max(g.x0, g.x);
  const y1 = Math.max(g.y0, g.y);
  if (g.phase !== 'end') {
    selBox.value = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    return;
  }
  selBox.value = null;
  selectInRect(x0, y0, x1, y1, g.shift);
  refresh();
}

function order(g: Gesture): void {
  if (place.key) {
    if (!isTouch(g)) cancelPlace();
    return;
  }
  if (takeAim()) return;
  if (smartOrder(g.x0, g.y0)) {
    if (isTouch(g)) navigator.vibrate?.(15);
  } else if (isTouch(g)) {
    // touch, nothing selected: long press on a building selects it
    clickSelect(g.x0, g.y0, false);
    refresh();
  }
}

function pan(g: Gesture): void {
  CAM.orbit = false;
  if (place.key && !g.afterPinch) setCursor(g.x, g.y);
  else dragGround(g.px, g.py, g.x, g.y);
}

function pinch(g: Gesture): void {
  CAM.orbit = false;
  camZoomTo(CAM.tdist / g.scale);
  CAM.tyaw += g.rotate;
  dragGround(g.px, g.py, g.x, g.y);
}

function togglePause(): void {
  setSpeed(SESSION.speed === 0 ? PREFS.speed : 0);
}

/** Esc: stop an inventory drag, else drop an aimed order, else close the message log, else stop placing, else close
 *  a menu, else cancel the last queued unit of a selected training building, else deselect. */
function cancel(): void {
  if (dragging()) {
    cancelDrag();
    return;
  }
  if (takeAim()) return;
  if (msgLogOpen.value) toggleMsgLog();
  else if (learnMenu.value) toggleLearnMenu();
  else if (place.key) cancelPlace();
  else if (buildMenu.value) buildMenu.value = false;
  else if (!cancelLastQueued()) selectNone();
}

/** A digit recalls its control group (Shift: adds the selection) unless it picks a building (see data/bindings.ts). */
function group(g: Gesture): void {
  if (buildMenu.value || place.key) return;
  const n = keyIndex('group', g);
  if (g.shift) storeGroup(n, true);
  else recallGroup(n);
}

input.on({
  point,
  select: live(select),
  boxSelect: live(boxSelect),
  order: live(order),
  pan: live(pan),
  pinch: live(pinch),
  rotate: live((g) => {
    CAM.tyaw -= (g.x - g.px) * CAMERA.rotDrag;
    CAM.rotating = g.phase !== 'end';
  }),
  zoom: (g) => {
    camZoomTo(CAM.tdist * CAMERA.wheel ** (g.wheel / 100));
  },
  buildMenu: live(() => (buildMenu.value ? closeBuildMenu() : openBuildMenu())),
  build: live((g) => {
    const key = BUILD_ORDER[keyIndex('build', g)];
    if ((buildMenu.value || place.key) && key) startPlace(key);
  }),
  group: live(group),
  groupSet: live((g) => storeGroup(keyIndex('groupSet', g), false)),
  cancel: live(cancel),
  demolish: live((g) => {
    if (g.trigger === 'key:Backspace' && cancelLastQueued()) return;
    demolishSelected();
  }),
  train: live((g) => {
    const kind = mainBuilding()?.def.trains?.[keyIndex('train', g)];
    if (kind) trainSelected(kind);
  }),
  skill: live((g) => {
    const k = heroKindDef().skills[keyIndex('skill', g)];
    if (k) skillKey(k);
  }),
  learnMenu: live(toggleLearnMenu),
  repair: live(repairSelected),
  upgrade: live(upgradeSelected),
  callWave: live(callWave),
  pause: live(togglePause),
  speedUp: live(() => setSpeed(stepSpeed(PREFS.speed, 1))),
  speedDown: live(() => setSpeed(stepSpeed(PREFS.speed, -1))),
  quickSave: live(() => void quickSave()),
  quickLoad: () => void quickLoad(),
  home: live(() => {
    const hit = newestAlert(G.time);
    const cc = hit ? null : BLD.find((b) => b.alive && b.def.key === 'cc');
    const to = hit ?? cc;
    if (to) camFocus(to.x, to.z);
  }),
  msgLog: live(toggleMsgLog),
  focusSelection: live(focusSelection),
  subgroup: live((g) => cycleSubgroup(g.shift)),
  move: live(() => giveOrder('move')),
  attack: live(() => giveOrder('attack')),
  stop: live(() => giveOrder('stop')),
  hold: live(() => giveOrder('hold')),
  patrol: live(() => giveOrder('patrol')),
});

/** Which of the action's keys fired: picks the nth building / soldier / group. */
const keyIndex = (action: 'build' | 'train' | 'group' | 'groupSet' | 'skill', g: Gesture): number =>
  (BINDINGS[action] as readonly string[]).indexOf(g.trigger);

let shownTouch: boolean | null = null;
let shownAim = false;
let shownCc = false;
/** Per frame: body.touch class (touch-only help texts), the touch confirm bar, and the build menu: selecting the
 *  town hall opens it (its card is the build page), deselecting it closes it. */
export function controlsUiUpdate(): void {
  const touch = input.pointer.touch;
  if (shownTouch !== touch) {
    shownTouch = touch;
    document.body.classList.toggle('touch', touch);
  }
  const aiming = !!aim.value;
  if (shownAim !== aiming) {
    shownAim = aiming;
    document.body.classList.toggle('aim', aiming);
  }
  confirmBarUpdate(touch && !!place.key);
  cursorUpdate();
  const cc = ccSelected();
  if (shownCc !== cc) {
    shownCc = cc;
    buildMenu.value = cc;
  }
}

function cursorHit(x: number, y: number): CursorHit {
  if (soldierAt(x, y)) return 'own';
  if (zombieHover(x, y) >= 0) return sel.units.size > 0 ? 'enemy' : 'none';
  if (dropAt(x, y) >= 0 && selHeroAny()) return 'drop';
  return buildingAt(x, y) ? 'own' : 'none';
}
function cursorMode(x: number, y: number): CursorMode {
  if (place.key) return place.ok ? 'place' : 'placeBlocked';
  const a = aim.value;
  if (!a) return 'normal';
  return a in SKILL && groundAt(x, y, _ta) && castCheck(a, _ta.x, _ta.z) ? 'aimBlocked' : 'aim';
}
const cursorMoved = { x: -1, y: -1, frame: 0 };
const CURSOR_REFRESH_FRAMES = 8;
/** Per frame: the mouse cursor for what is under the pointer and the input mode (cursor.ts); touch keeps the arrow. A
 *  locked pointer is drawn as #vcursor, so a HUD panel under it counts as no hit. The hit search runs when the pointer
 *  moved, else every few frames (zombies walk, the selection changes). */
function cursorUpdate(): void {
  const p = input.pointer;
  const c = cursorMoved;
  c.frame++;
  if (p.x === c.x && p.y === c.y && c.frame % CURSOR_REFRESH_FRAMES) return;
  c.x = p.x;
  c.y = p.y;
  let s: CursorState = 'default';
  if (
    SESSION.started &&
    !p.touch &&
    p.inside &&
    !dragging() &&
    (!input.locked || document.elementFromPoint(p.x, p.y) === canvas)
  ) {
    const mode = cursorMode(p.x, p.y);
    s = cursorFor(mode === 'normal' ? cursorHit(p.x, p.y) : 'none', mode);
  }
  cursorApply(s);
}
/** Touch confirm bar while placing; a new signal value only when what it shows changed. */
function confirmBarUpdate(show: boolean): void {
  const c = touchConfirm.value;
  if (!show) {
    if (c) touchConfirm.value = null;
    return;
  }
  const n = buildableCount();
  if (!c || c.ok !== place.ok || c.n !== n) touchConfirm.value = { ok: place.ok, n };
}
