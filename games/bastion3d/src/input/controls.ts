// player controls: handlers for every action in data/bindings.ts (mouse, keyboard).
// Mouse: left click selects (or gives an aimed order), left drag box-selects, right click orders, middle drag rotates,
// wheel zooms.
import type { Gesture } from '@wc3dev/input';
import { playerDeputy } from '../ai/control-state.ts';
import { planAt } from '../ai/deputy-sites.ts';
import { PREFS } from '../app/prefs.ts';
import { quickLoad, quickSave } from '../app/session.ts';
import { stepSpeed } from '../app/speed.ts';
import { muteBuildingHover } from '../buildings/building-hover.ts';
import { _gp, cancelPlace, commitPlace, place, startPlace } from '../buildings/place.ts';
import { keyedTrains } from '../buildings/train.ts';
import { POT0 } from '../data/hero.ts';
import { CAMERA } from '../data/view.ts';
import * as act from '../hud/actions.ts';
import { camBookmark, camHome, focusKey } from '../hud/cam-actions.ts';
import { controlKey } from '../hud/control-ui.tsx';
import { hotkeysBlocked } from '../hud/esc.ts';
import { escPress } from '../hud/esc-press.ts';
import { pickAround, skillKey, takeForge } from '../hud/hero-actions.ts';
import { overloadSelected, switchSelected } from '../hud/mech-card.ts';
import { toggleMsgLog } from '../hud/msg-log.tsx';
import {
  aim,
  buildMenu,
  gameMenu,
  menuOpen,
  refresh,
  SESSION,
  selBox,
  stepBuildTab,
  technology,
  visibleBuildings,
} from '../hud/state.ts';
import { hideTip } from '../hud/tooltip.tsx';
import { CAM, camWheel, groundAt, input } from '../render/camera.ts';
import { canvas } from '../render/render.ts';
import { watchToggle } from '../render/spectator.ts';
import { command } from '../sim/commands.ts';
import { G, heroKindDef } from '../sim/game-state.ts';
import { HALF } from '../world/grid.ts';
import { cursorUpdate } from './cursor-update.ts';
import { BINDINGS, trainIndex } from './keymap.ts';
import { aimedOrder, smartOrder } from './order-input.ts';
import { clickSelect, selectInRect } from './picking.ts';
import { ccSelected, hasGroup, mainBuilding, sel } from './selection.ts';

/** Wraps a handler so it only runs during a game with no menu open over it. */
const live =
  (f: (g: Gesture) => void) =>
  (g: Gesture): void => {
    if (technology.value || !SESSION.started || hotkeysBlocked(gameMenu.value, menuOpen.value)) return;
    muteBuildingHover();
    f(g);
  };
/** Like `live`, but menus do not block it (Esc closes the game menu, including settings opened from the launcher). */
const liveEsc =
  (f: (g: Gesture) => void) =>
  (g: Gesture): void => {
    if (SESSION.started || gameMenu.value !== '') f(g);
  };

/** Every placement starts a drag at the press: a click builds one, a drag a line (walls) or a row (others). */
function dragAnchor(x: number, y: number): void {
  if (groundAt(x, y, _gp)) place.drag = [Math.floor(_gp.x + HALF), Math.floor(_gp.z + HALF)];
}

function point(g: Gesture): void {
  canvas.focus();
  if (!SESSION.started || !place.key) return;
  dragAnchor(g.x, g.y);
}

function select(g: Gesture): void {
  if (place.key) {
    if (place.drag) commitPlace();
    return;
  }
  if (!aimedOrder(g.x0, g.y0)) clickSelect(g.x0, g.y0, g.shift, g.taps);
  refresh();
}

/** A box smaller than this either way is a click whose hand slipped. */
const SLIP_PX = 16;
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
  if (x1 - x0 < SLIP_PX && y1 - y0 < SLIP_PX) {
    select(g);
    return;
  }
  selectInRect(x0, y0, x1, y1, g.shift);
  refresh();
}

function order(g: Gesture): void {
  if (buildMenu.value === 'blueprint' && groundAt(g.x0, g.y0, _gp) && planAt(_gp.x, _gp.z) >= 0) {
    act.report(command({ t: 'blueprint', op: 'remove', x: _gp.x, z: _gp.z }));
    return;
  }
  if (place.key) {
    if (G.founded) cancelPlace();
    return;
  }
  if (takeForge()) return;
  if (!act.takeAim()) smartOrder(g.x0, g.y0);
}

function togglePause(): void {
  act.announceSpeed(SESSION.speed === 0 ? PREFS.speed : 0);
}

/** True when nothing is selected (the idle command card already shows the building grid). */
const isIdle = (): boolean => !sel.units.size && !sel.bs.size && !sel.z;
/**
 * Build key `n` starts placement when the build menu/placement is active, or when idle without a bound group on `n`.
 */
const wantsBuildKey = (n: number): boolean => !!buildMenu.value || !!place.key || (isIdle() && !hasGroup(n));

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
    const key = visibleBuildings()[n];
    if (!g.shift && key && wantsBuildKey(n)) startPlace(key);
  }),
  group: live(group),
  groupSet: live((g) => act.storeGroup(keyIndex('groupSet', g), false)),
  technology: liveEsc(() => {
    if (SESSION.started && !hotkeysBlocked(gameMenu.value, menuOpen.value)) {
      hideTip();
      technology.value = !technology.value;
    }
  }),
  cancel: liveEsc(() => {
    if (technology.value) {
      hideTip();
      technology.value = false;
    } else escPress();
  }),
  demolish: live((g) => {
    if (g.trigger === 'key:Backspace' && act.cancelLastQueued()) return;
    act.demolishSelected();
  }),
  train: live((g) => {
    const b = mainBuilding();
    if (g.trigger === BINDINGS.train[0] && overloadSelected()) return;
    const kind = b && keyedTrains(b)[trainIndex(g.trigger, g.shift)];
    if (kind) act.trainSelected(kind);
  }),
  skill: live((g) => {
    const k = heroKindDef().skills[keyIndex('skill', g)];
    if (k) skillKey(k, g.shift, input.held('learnMenu'));
  }),
  item: live((g) => act.useItem(POT0 + keyIndex('item', g))),
  pickArea: live(pickAround),
  ctl: live((g) => controlKey(false, g.shift)),
  ctlAll: live((g) => controlKey(true, g.shift)),
  repair: live(act.repairSelected),
  upgrade: live(() => switchSelected() || act.upgradeSelected()),
  callWave: live(act.callWave),
  pause: live(togglePause),
  speedUp: live(() => act.announceSpeed(stepSpeed(SESSION.speed || PREFS.speed, 1, !!playerDeputy().army))),
  speedDown: live(() => act.announceSpeed(stepSpeed(SESSION.speed || PREFS.speed, -1, !!playerDeputy().army))),
  quickSave: live(() => void quickSave()),
  quickLoad: () => void quickLoad(),
  home: live((g) => {
    if (!g.shift) camHome();
  }),
  spectate: live((g) => {
    if (g.shift) watchToggle();
  }),
  msgLog: live(toggleMsgLog),
  focusSelection: live((g) => focusKey(g.shift)),
  subgroup: live((g) => {
    if (G.founded && (buildMenu.value || place.key || isIdle())) {
      if (place.key) cancelPlace();
      hideTip();
      stepBuildTab(g.shift ? -1 : 1);
      refresh();
    } else act.cycleSubgroup(g.shift);
  }),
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

let shownAim = false;
let shownCc = false;
/** Close a previous build page on entering or leaving the command centre. */
export function controlsUiUpdate(): void {
  const aiming = !!aim.value;
  if (shownAim !== aiming) {
    shownAim = aiming;
    document.body.classList.toggle('aim', aiming);
  }
  cursorUpdate();
  const cc = ccSelected();
  if (shownCc !== cc) {
    if (place.key && buildMenu.value === 'blueprint') cancelPlace();
    shownCc = cc;
    buildMenu.value = false;
    refresh();
  }
}
