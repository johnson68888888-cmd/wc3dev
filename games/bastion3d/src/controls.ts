// player controls: handlers for every action in data/bindings.ts (mouse, touch, keyboard) and the touch confirm bar.
// Mouse: left click selects (or gives an aimed order), left drag box-selects, right click orders, middle drag rotates,
// wheel zooms.
// Touch: tap selects, drag pans, long press orders, two fingers pinch / twist / pan. While placing a building a drag
// draws the line (walls) or row (other buildings) and the confirm bar builds it.
import type { Gesture } from '@wc3dev/input';
import { V3 } from '@wc3dev/procgeo';
import { muteBuildingHover } from './building-hover.ts';
import { CAM, camDrag, camWheel, camZoomTo, groundAt, input } from './camera.ts';
import { type CursorHit, type CursorMode, type CursorState, cursorApply, cursorFor } from './cursor.ts';
import { BUILD_ORDER } from './data/buildings.ts';
import { SKILL } from './data/skills.ts';
import { CAMERA } from './data/view.ts';
import { G, heroKindDef } from './game-state.ts';
import { HALF } from './grid.ts';
import { castCheck } from './hero-skills.ts';
import * as act from './hud/actions.ts';
import { camBookmark, camHome, focusKey } from './hud/cam-actions.ts';
import { hotkeysBlocked } from './hud/esc.ts';
import { escPress } from './hud/esc-press.ts';
import { selHeroAny, skillKey, toggleLearnMenu } from './hud/hero-actions.ts';
import { dragging } from './hud/inv-drag.ts';
import { toggleMsgLog } from './hud/msg-log.tsx';
import { aim, buildMenu, gameMenu, menuOpen, refresh, SESSION, selBox, touchConfirm } from './hud/state.ts';
import { hideTip } from './hud/tooltip.tsx';
import { BINDINGS } from './keymap.ts';
import { aimedOrder, smartOrder } from './order-input.ts';
import { buildingAt, clickSelect, dropAt, selectInRect, soldierAt, zombieHover } from './picking.ts';
import { _gp, buildableCount, cancelPlace, commitPlace, place, startPlace } from './place.ts';
import { PREFS } from './prefs.ts';
import { canvas } from './render.ts';
import { ccSelected, hasGroup, mainBuilding, sel } from './selection.ts';
import { quickLoad, quickSave } from './session.ts';
import { stepSpeed } from './speed.ts';

const _ta = new V3();
const _tb = new V3();
const isTouch = (g: Gesture): boolean => g.trigger.startsWith('touch');
/** Wraps a handler so it only runs during a game with no menu open over it. */
const live =
  (f: (g: Gesture) => void) =>
  (g: Gesture): void => {
    if (!SESSION.started || hotkeysBlocked(gameMenu.value, menuOpen.value)) return;
    muteBuildingHover();
    f(g);
  };
/** Like `live`, but menus do not block it (Esc closes the game menu, including settings opened from the launcher). */
const liveEsc =
  (f: (g: Gesture) => void) =>
  (g: Gesture): void => {
    if (SESSION.started || gameMenu.value !== '') f(g);
  };

// keep the ground point under screen point (sx0, sy0) under (sx1, sy1)
function dragGround(sx0: number, sy0: number, sx1: number, sy1: number): void {
  if (!groundAt(sx0, sy0, _ta) || !groundAt(sx1, sy1, _tb)) return;
  camDrag(_ta.x - _tb.x, _ta.z - _tb.z);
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
    if (!isTouch(g) && G.founded) cancelPlace();
    return;
  }
  if (act.takeAim()) return;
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
  act.announceSpeed(SESSION.speed === 0 ? PREFS.speed : 0);
}

/** True when nothing is selected (the idle command card already shows the building grid). */
const isIdle = (): boolean => !sel.units.size && !sel.bs.size && !sel.z;
/**
 * Build key `n` starts placement when the build menu/placement is active, or when idle without a bound group on `n`.
 */
const wantsBuildKey = (n: number): boolean => buildMenu.value || !!place.key || (isIdle() && !hasGroup(n));

/** A digit recalls its control group (Shift: adds the selection) unless it picks a building (see data/bindings.ts). */
function group(g: Gesture): void {
  const n = keyIndex('group', g);
  if (!g.shift && wantsBuildKey(n)) return;
  if (g.shift) act.storeGroup(n, true);
  else act.recallGroup(n);
}

input.on({
  point,
  select: live(select),
  boxSelect: live(boxSelect),
  order: live(order),
  pan: live(pan),
  pinch: live(pinch),
  rotate: live((g) => {
    CAM.tyaw -= (g.x - g.px) * CAMERA.rotDrag * (input.locked ? 1 : PREFS.mouseSens);
    CAM.rotating = g.phase !== 'end';
  }),
  zoom: (g) => camWheel(g.wheel),
  buildMenu: live(() => {
    if (!G.founded) return;
    if (buildMenu.value) act.closeBuildMenu();
    else act.openBuildMenu();
  }),
  build: live((g) => {
    if (!G.founded) return;
    const n = keyIndex('build', g);
    const key = BUILD_ORDER[n];
    if (!g.shift && key && wantsBuildKey(n)) startPlace(key);
  }),
  group: live(group),
  groupSet: live((g) => act.storeGroup(keyIndex('groupSet', g), false)),
  cancel: liveEsc(escPress),
  demolish: live((g) => {
    if (g.trigger === 'key:Backspace' && act.cancelLastQueued()) return;
    act.demolishSelected();
  }),
  train: live((g) => {
    const kind = mainBuilding()?.def.trains?.[keyIndex('train', g)];
    if (kind) act.trainSelected(kind);
  }),
  skill: live((g) => {
    const k = heroKindDef().skills[keyIndex('skill', g)];
    if (k) skillKey(k, g.shift);
  }),
  item: live((g) => act.useItem(keyIndex('item', g))),
  learnMenu: live(toggleLearnMenu),
  repair: live(act.repairSelected),
  upgrade: live(act.upgradeSelected),
  callWave: live(act.callWave),
  pause: live(togglePause),
  speedUp: live(() => act.announceSpeed(stepSpeed(PREFS.speed, 1))),
  speedDown: live(() => act.announceSpeed(stepSpeed(PREFS.speed, -1))),
  quickSave: live(() => void quickSave()),
  quickLoad: () => void quickLoad(),
  home: live(camHome),
  msgLog: live(toggleMsgLog),
  focusSelection: live((g) => focusKey(g.shift)),
  subgroup: live((g) => act.cycleSubgroup(g.shift)),
  selectHero: live(act.selectHero),
  selectArmy: live(act.selectAllSoldiers),
  selectIdle: live(act.selectIdle),
  camRecall: live((g) => camBookmark(keyIndex('camRecall', g), g.shift)),
  move: live(() => act.giveOrder('move')),
  attack: live(() => act.giveOrder('attack')),
  stop: live(() => act.giveOrder('stop')),
  hold: live(() => act.giveOrder('hold')),
  patrol: live(() => act.giveOrder('patrol')),
});

/** Which of the action's keys fired: picks the nth building / soldier / group. */
const keyIndex = (action: keyof typeof BINDINGS, g: Gesture): number =>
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
