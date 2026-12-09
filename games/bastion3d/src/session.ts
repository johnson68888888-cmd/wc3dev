// Session flow: start a new game, save slots (IndexedDB; slot 0 = quick save), autosave + pause when the page is
// hidden, replay files (download, open, play read-only).
import { createSaveSlots, createStepLoop } from '@wc3dev/core';
import { bloodReset } from './blood-view.ts';
import { BLD } from './buildings.ts';
import { CAM, camFocus, camStart } from './camera.ts';
import { camMarksClear } from './camera-bookmarks.ts';
import { command, lockCommands } from './commands.ts';
import { craterReset } from './crater-view.ts';
import { DEFAULT_MAP, type MapSpec } from './data/map.ts';
import { DEFAULT_RULES, type GameRules } from './data/rules.ts';
import { MAX_FRAME_STEPS } from './data/settings.ts';
import { CAMERA, REPLAY, SAVE_SLOTS } from './data/view.ts';
import { focusBack, focusLost } from './focus-pause.ts';
import { footprintReset } from './footprint-view.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { CAMP } from './grid.ts';
import { setSpeed } from './hud/actions.ts';
import { hotkey } from './hud/hotkeys.ts';
import {
  buildMenu,
  canContinue,
  endResult,
  endScore,
  menuOpen,
  msg,
  refresh,
  replayBar,
  SESSION,
  slotList,
} from './hud/state.ts';
import { legacyCmd, runEnd } from './legacy.ts';
import { minimapDirty } from './minimap.ts';
import { nightSnap } from './night-view.ts';
import { selectNone } from './picking.ts';
import { cancelPlace } from './place.ts';
import { PREFS } from './prefs.ts';
import { presentEvents, presentReset } from './present.ts';
import { canvas } from './render.ts';
import { createReplayPlayer, parseReplay, type ReplayPlayer, replayFile } from './replay-play.ts';
import { rubbleViewReset } from './rubble-view.ts';
import { loadGame, SAVE_VERSION, type Save, saveGame } from './save.ts';
import { clearSlot, metaKey, migrateLegacy, newestSlot, type SaveMeta, slotKey, writeSlot } from './save-meta.ts';
import { groupsClear } from './selection.ts';
import { SIM_HZ } from './sim.ts';
import { fireViewReset } from './tree-fire-view.ts';
import { afterWorld } from './world.ts';

export const loop = createStepLoop(SIM_HZ, MAX_FRAME_STEPS);
const saves = createSaveSlots<Save>('bastion3d', SAVE_VERSION);
const metas = createSaveSlots<SaveMeta>('bastion3d', SAVE_VERSION);

/** Drops every ground decal / heap; useMap() skips forestBuild (their other caller) on a same-map restart. */
function groundViewReset(): void {
  craterReset();
  bloodReset();
  footprintReset();
  rubbleViewReset();
  fireViewReset();
}

function enter(): void {
  endReplay();
  presentReset();
  groundViewReset();
  nightSnap();
  loop.reset();
  cancelPlace();
  buildMenu.value = false;
  groupsClear();
  camMarksClear();
  selectNone();
  SESSION.started = true;
  CAM.orbit = false;
  menuOpen.value = false;
  endResult.value = null;
  endScore.value = null;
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
  newGame(diff, (Math.random() * 2 ** 31) | 0, map, rules);
  runEnd.value = null;
  const start = legacyCmd();
  if (start) command(start);
  return afterWorld(() => {
    enter();
    camStart();
    const mins = +(G.rules.firstWave / 60).toFixed(1);
    msg(`建造民居和伐木场发展经济，第一波尸潮 ${mins} 分钟后到来`, 'good');
  });
}
/** Writes slot `n` (0: quick save). `quiet`: no message (autosave). */
export async function saveSlot(n: number, quiet = false): Promise<void> {
  if (!SESSION.started || G.over) return;
  const ok = await writeSlot(saves, metas, n, saveGame(), Date.now());
  await refreshSlots();
  if (quiet) return;
  if (ok) msg(n ? `已存入存档位 ${n}` : `已存档（${hotkey('quickLoad')} 读档）`, 'good');
  else msg('存档失败：浏览器不允许本地存储');
}
export const quickSave = (quiet = false): Promise<void> => saveSlot(0, quiet);
export async function loadSlot(n: number): Promise<void> {
  const s = await saves.get(slotKey(n));
  if (!s) return msg('没有存档');
  loadGame(s, { owned: true });
  await afterWorld(() => {
    enter();
    const cc = BLD.find((b) => b.alive && b.def.key === 'cc');
    camFocus((cc?.x ?? CAMP.x) + CAMERA.startX, (cc?.z ?? CAMP.z) + CAMERA.startZ);
    msg(`已读档：第 ${G.wave} 波`, 'good');
  });
}
export const quickLoad = (): Promise<void> => loadSlot(0);
/** The lobby's continue button: the newest slot. */
export async function loadNewest(): Promise<void> {
  const n = newestSlot(await readMetas());
  if (n >= 0) await loadSlot(n);
}
export async function deleteSlot(n: number): Promise<void> {
  await clearSlot(saves, metas, n);
  await refreshSlots();
}
function readMetas(): Promise<(SaveMeta | undefined)[]> {
  return Promise.all(Array.from({ length: SAVE_SLOTS + 1 }, (_, n) => metas.get(metaKey(n))));
}
/** Re-reads the slot metas into `slotList` and the continue button's visibility. */
async function refreshSlots(): Promise<void> {
  const list = await readMetas();
  slotList.value = list;
  canContinue.value = newestSlot(list) >= 0;
}
let migrated = false;
/** Shows the continue button when a save exists (first call also moves a pre-slot save into slot 0). */
export async function offerContinue(): Promise<void> {
  if (!migrated) {
    migrated = true;
    await migrateLegacy(saves, metas);
  }
  await refreshSlots();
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
  const f = player?.file ?? replayFile();
  const url = URL.createObjectURL(new Blob([JSON.stringify(f)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `bastion3d-${f.seed}-${f.steps}.replay.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url));
}
/** Plays a replay file's text read-only from its start: '' once it plays, else why it can't. */
export async function playReplay(text: string): Promise<string> {
  const f = parseReplay(text);
  if (typeof f === 'string') return f;
  let p: ReplayPlayer;
  try {
    p = createReplayPlayer(f, REPLAY.keyEvery);
  } catch {
    return '回放文件已损坏';
  }
  runEnd.value = null;
  await afterWorld(() => {
    enter();
    player = p;
    SESSION.replay = true;
    SESSION.speed = 1;
    lockCommands('回放中只能观看');
    camStart();
    replaySync();
    msg('回放开始：只能观看，镜头可自由移动', 'good');
  });
  return '';
}
/** Leaves the replay for the start menu. */
export function quitReplay(): void {
  endReplay();
  SESSION.started = false;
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
