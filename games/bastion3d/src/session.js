// Session flow: start a new game, quick save / load (IndexedDB), autosave when the page is hidden.
import { createStepLoop } from '@wc3dev/core';
import { CAM, camFocus, canvas } from './render.js';
import { G, newGame } from './game.ts';
import { SIM_HZ } from './sim.ts';
import { loadGame, saveGame } from './save.ts';
import { readSave, storeSave } from './save-store.ts';
import { presentReset } from './present.js';
import { cancelPlace, selectNone } from './place.js';
import { setSpeed } from './hud/actions.ts';
import { canContinue, endResult, menuOpen, msg } from './hud/state.ts';

export const loop = createStepLoop(SIM_HZ, 12);
const SLOT = 'quick';

function enter() {
  presentReset();
  loop.reset();
  cancelPlace();
  selectNone();
  G.started = true;
  CAM.orbit = false;
  menuOpen.value = false;
  endResult.value = null;
  setSpeed(1);
  canvas.focus();
}
export function startGame(diff) {
  newGame(diff, (Math.random() * 2 ** 31) | 0);
  enter();
  camFocus(0, 5);
  CAM.tdist = 42;
  CAM.tyaw = 0.55;
  msg('建造民居和伐木场发展经济，第一波尸潮 3 分钟后到来', 'good');
}
export async function quickSave(quiet = false) {
  if (!G.started || G.over) return;
  await storeSave(SLOT, saveGame());
  if (!quiet) msg('已存档（L 读档）', 'good');
}
export async function quickLoad() {
  const s = await readSave(SLOT);
  if (!s) return msg('没有存档');
  loadGame(s);
  enter();
  camFocus(0, 5);
  msg(`已读档：第 ${G.wave} 波`, 'good');
}
/** Shows the menu's continue button when a save exists. */
export async function offerContinue() {
  const s = await readSave(SLOT).catch(() => undefined);
  canContinue.value = !!s;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') quickSave(true);
});
