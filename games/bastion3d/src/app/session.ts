// Session flow: start a new game, save slots (IndexedDB; slot 0 = quick save), autosave + pause when the page is
// hidden, replay files (download, open, play read-only).
import { createStepLoop } from '@wc3dev/core';
import { craterReset } from '../boss/crater-view.ts';
import { BLD } from '../buildings/buildings.ts';
import { cancelPlace, startPlace } from '../buildings/place.ts';
import { remainsReset } from '../buildings/remains-view.ts';
import { FAVORITES_TAB } from '../data/build-tabs.ts';
import { DEFAULT_MAP, type MapSpec } from '../data/map.ts';
import { DEFAULT_RULES, firstWaveSeconds, type GameRules } from '../data/rules.ts';
import { MAX_FRAME_STEPS } from '../data/settings.ts';
import { CAMERA, REPLAY } from '../data/view.ts';
import { fireViewReset } from '../fire/tree-fire-view.ts';
import { bloodReset } from '../fx/blood-view.ts';
import { presentEvents, presentReset } from '../fx/present.ts';
import { presentStages } from '../fx/present-stage.ts';
import { setSpeed } from '../hud/actions.ts';
import { hotkey } from '../hud/hotkeys.ts';
import { saveFaultText } from '../hud/save-fault.ts';
import {
  activeSlotSandbox,
  buildMenu,
  buildTab,
  deputyOpen,
  endResult,
  endScore,
  menuOpen,
  msg,
  playingSandbox,
  refresh,
  replayBar,
  SESSION,
  technology,
} from '../hud/state.ts';
import { t } from '../i18n/t.ts';
import { selectNone } from '../input/picking.ts';
import { groupsClear } from '../input/selection.ts';
import { legacyCmd, runEnd } from '../meta/legacy.ts';
import { minimapDirty } from '../minimap/minimap.ts';
import { CAM, camFocus, camStart } from '../render/camera.ts';
import { camMarksClear } from '../render/camera-bookmarks.ts';
import { canvas } from '../render/render.ts';
import { createReplayPlayer, parseReplay, type ReplayPlayer } from '../save/replay-play.ts';
import { loadGame } from '../save/save.ts';
import { newestSlot, slotKey, writeSlot } from '../save/save-meta.ts';
import { bankSlot, metas, readMetas, refreshSlots, saves } from '../save/save-store.ts';
import { command, lockCommands } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { footprintReset } from '../units/footprint-view.ts';
import { nightSnap } from '../weather/night-view.ts';
import { CAMP } from '../world/grid.ts';
import { captureBattle, captureReplay, leaveBattle } from './battle.ts';
import { focusBack, focusLost } from './focus-pause.ts';
import { PREFS } from './prefs.ts';
import { matchView, pictureReady } from './prepare.ts';

export const loop = createStepLoop(SIM_HZ, MAX_FRAME_STEPS);

function afterEnter(then: () => void): Promise<void> | undefined {
  const p = matchView();
  if (!p) {
    then();
    return undefined;
  }
  return p.then(then);
}

/** Drops every ground decal / heap; useMap() skips forestBuild (their other caller) on a same-map restart. */
function groundViewReset(): void {
  craterReset();
  bloodReset();
  footprintReset();
  remainsReset();
  fireViewReset();
}

function enter(): void {
  endReplay();
  presentReset();
  presentStages();
  groundViewReset();
  nightSnap();
  loop.reset();
  cancelPlace();
  deputyOpen.value = false;
  buildMenu.value = false;
  buildTab.value = FAVORITES_TAB;
  groupsClear();
  camMarksClear();
  selectNone();
  SESSION.started = true;
  CAM.orbit = false;
  technology.value = false;
  playingSandbox.value = !!G.rules.dayCycle;
  menuOpen.value = false;
  endResult.value = null;
  endScore.value = null;
  runEnd.value = null;
  setSpeed(PREFS.speed);
  minimapDirty();
  refresh();
  canvas.focus();
}
/** New game on `map` with `rules`; begins at once when the view already shows that map, else once built. */
export function startGame(
  diff: number,
  map: MapSpec = DEFAULT_MAP,
  rules: GameRules = DEFAULT_RULES,
): Promise<void> | undefined {
  endReplay();
  leaveBattle();
  newGame(diff, (Math.random() * 2 ** 31) | 0, map, rules);
  // Record the new-match default at step zero. Saves and replays supply their own deputy state.
  command({ t: 'deputy', on: true, level: 3 });
  const start = G.rules.dayCycle ? null : legacyCmd();
  if (start) command(start);
  if (PREFS.pickupSalvage !== G.loot.auto) command({ t: 'lootAuto', q: PREFS.pickupSalvage });
  return afterEnter(() => {
    enter();
    camStart();
    if (!G.founded) {
      startPlace('cc');
      msg(t`自由浏览地形（含高地悬崖），左键在任意平地建造指挥中心开局`, 'good');
      return;
    }
    const mins = +(firstWaveSeconds(G.rules) / 60).toFixed(1);
    msg(t`建造民居和伐木场发展经济，第一波尸潮 ${mins} 分钟后到来`, 'good');
  });
}
/** Writes slot `n` (0: quick save). `quiet`: no message when it worked (autosave); a failure always says why. */
export async function saveSlot(n: number, quiet = false): Promise<void> {
  if (!SESSION.started || SESSION.replay || G.over) return;
  const sandbox = !!G.rules.dayCycle;
  const save = await captureBattle();
  if (!save) return;
  const fault = await writeSlot(saves, metas, bankSlot(n, sandbox), save, Date.now());
  await refreshSlots(sandbox);
  if (fault) msg(quiet ? t`自动${saveFaultText(fault, false)}` : saveFaultText(fault, false), 'bad');
  else if (!quiet) msg(n ? t`已存入存档位 ${n}` : t`已存档（${hotkey('quickLoad')} 读档）`, 'good');
}
export const quickSave = (quiet = false): Promise<void> => saveSlot(0, quiet);
export async function loadSlot(n: number, sandbox = activeSlotSandbox.value): Promise<void> {
  const r = await saves.read(slotKey(bankSlot(n, sandbox)));
  if (!('save' in r)) return msg(saveFaultText(r, true), r.problem === 'none' ? '' : 'bad');
  leaveBattle();
  loadGame(r.save, { owned: true });
  await afterEnter(() => {
    enter();
    const cc = BLD.find((b) => b.alive && b.def.key === 'cc');
    camFocus((cc?.x ?? CAMP.x) + CAMERA.startX, (cc?.z ?? CAMP.z) + CAMERA.startZ);
    if (!G.founded) startPlace('cc');
    msg(G.founded ? t`已读档：第 ${G.wave} 波` : t`已读档：请选择基地建造位置`, 'good');
  });
}
export const quickLoad = (): Promise<void> => loadSlot(0);
/** The lobby's continue button: the newest slot. */
async function loadNewest(): Promise<void> {
  const sandbox = activeSlotSandbox.value;
  const n = newestSlot(await readMetas(sandbox));
  if (n >= 0) await loadSlot(n, sandbox);
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'hidden') return focusBack();
  void quickSave(true);
  focusLost();
});

let player: ReplayPlayer | null = null;
function endReplay(): void {
  player = null;
  SESSION.replay = false;
  lockCommands('');
  replayBar.value = null;
}
/** Downloads the game as a replay file: the replay playing, else the live game from its start. */
export function saveReplay(): void {
  if (player) download(player.file);
  else void captureReplay().then(download);
}
function download(f: ReplayPlayer['file'] | null): void {
  if (!f) return;
  const url = URL.createObjectURL(new Blob([JSON.stringify(f)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `bastion3d-${f.seed}-${f.steps}.replay.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url));
}
/** Plays a replay file's text read-only from its start: '' once it plays, else why it can't. */
async function playReplay(text: string): Promise<string> {
  const f = parseReplay(text);
  if (typeof f === 'string') return f;
  let p: ReplayPlayer;
  try {
    leaveBattle();
    p = createReplayPlayer(f, REPLAY.keyEvery);
  } catch {
    return t`回放文件已损坏`;
  }
  runEnd.value = null;
  await afterEnter(() => {
    enter();
    player = p;
    SESSION.replay = true;
    SESSION.speed = 1;
    lockCommands(t`回放中只能观看`);
    camStart();
    replaySync();
    msg(t`回放开始：只能观看，镜头可自由移动`, 'good');
  });
  return '';
}
/** Leaves the replay for the start menu. */
export function quitReplay(): void {
  endReplay();
  SESSION.started = false;
  technology.value = false;
  menuOpen.value = true;
}
/** The bar's seek to step `to`. */
export function replaySeek(to: number): void {
  player?.seek(to);
  replaySync();
}
/** The bar's speed (0 pauses); playing on from the end starts over. */
export function replaySpeed(s: number): void {
  if (!player) return;
  if (s > 0 && G.step >= player.file.steps && player.target() < 0) player.seek(0);
  SESSION.speed = s;
  replaySync();
}
const replayStep = (): void => {
  if (!player?.step()) SESSION.speed = 0;
  presentEvents();
};
/** Per frame while a replay plays: a seek re-simulates for up to REPLAY.seekMs, else the replay runs at the bar's
 *  speed and pauses at its end. */
export function replayFrame(rdt: number): void {
  const p = player;
  if (!p) return;
  if (p.target() >= 0) {
    const end = performance.now() + REPLAY.seekMs;
    while (p.seekStep() && performance.now() < end);
    if (p.target() < 0) {
      presentReset();
      groundViewReset();
      nightSnap();
      loop.reset();
    }
  } else loop.advance(rdt * SESSION.speed, replayStep);
  replaySync();
}
/** Updates the bar when what it shows changed (to the second). */
function replaySync(): void {
  const p = player;
  if (!p) return;
  const b = replayBar.value;
  const seeking = p.target() >= 0;
  const step = seeking ? p.target() : G.step;
  const desync = p.desync();
  const same =
    b &&
    Math.floor(b.step / SIM_HZ) === Math.floor(step / SIM_HZ) &&
    b.seeking === seeking &&
    b.speed === SESSION.speed &&
    b.desync === desync;
  if (!same) replayBar.value = { step, steps: p.file.steps, speed: SESSION.speed, seeking, desync };
}

/** Launcher-facing session entry points exposed through EngineApi. */
export const SESSION_API = { pictureReady, startGame, loadNewest, loadSlot, playReplay, saveReplay };
