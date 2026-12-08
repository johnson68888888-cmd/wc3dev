// Session flow: start a new game, quick save / load (IndexedDB), autosave when the page is hidden.
import { createSaveSlots, createStepLoop } from '@wc3dev/core';
import { CAM, camFocus, camStart } from './camera.ts';
import { command } from './commands.ts';
import { FIRST_WAVE } from './data/game.ts';
import { DEFAULT_MAP, type MapSpec } from './data/map.ts';
import { MAX_FRAME_STEPS } from './data/settings.ts';
import { CAMERA } from './data/view.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { setSpeed } from './hud/actions.ts';
import { hotkey } from './hud/hotkeys.ts';
import { buildMenu, canContinue, endResult, endScore, menuOpen, msg, SESSION } from './hud/state.ts';
import { legacyCmd, runEnd } from './legacy.ts';
import { nightSnap } from './night-view.ts';
import { selectNone } from './picking.ts';
import { cancelPlace } from './place.ts';
import { PREFS } from './prefs.ts';
import { presentReset } from './present.ts';
import { canvas } from './render.ts';
import { loadGame, SAVE_VERSION, type Save, saveGame } from './save.ts';
import { groupsClear } from './selection.ts';
import { camMarksClear } from './selection-quick.ts';
import { SIM_HZ } from './sim.ts';
import { afterWorld } from './world.ts';

export const loop = createStepLoop(SIM_HZ, MAX_FRAME_STEPS);
const SLOT = 'quick';
const saves = createSaveSlots<Save>('bastion3d', SAVE_VERSION);

function enter(): void {
  presentReset();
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
  canvas.focus();
}
/** New game on `map`; it begins at once when the view already shows that map, else once the map is built. */
export function startGame(diff: number, map: MapSpec = DEFAULT_MAP): Promise<void> | undefined {
  newGame(diff, (Math.random() * 2 ** 31) | 0, map);
  runEnd.value = null;
  const start = legacyCmd();
  if (start) command(start);
  return afterWorld(() => {
    enter();
    camStart();
    msg(`建造民居和伐木场发展经济，第一波尸潮 ${FIRST_WAVE / 60} 分钟后到来`, 'good');
  });
}
export async function quickSave(quiet = false): Promise<void> {
  if (!SESSION.started || G.over) return;
  const ok = await saves.put(SLOT, saveGame());
  if (quiet) return;
  if (ok) msg(`已存档（${hotkey('quickLoad')} 读档）`, 'good');
  else msg('存档失败：浏览器不允许本地存储');
}
export async function quickLoad(): Promise<void> {
  const s = await saves.get(SLOT);
  if (!s) return msg('没有存档');
  loadGame(s);
  await afterWorld(() => {
    enter();
    camFocus(CAMERA.startX, CAMERA.startZ);
    msg(`已读档：第 ${G.wave} 波`, 'good');
  });
}
/** Shows the menu's continue button when a save exists. */
export async function offerContinue(): Promise<void> {
  const s = await saves.get(SLOT);
  canContinue.value = !!s;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void quickSave(true);
});
