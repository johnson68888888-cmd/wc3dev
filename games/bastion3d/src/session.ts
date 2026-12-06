// Session flow: start a new game, quick save / load (IndexedDB), autosave when the page is hidden.
import { createSaveSlots, createStepLoop } from '@wc3dev/core';
import { CAM, camFocus, camStart } from './camera.ts';
import { FIRST_WAVE } from './data/game.ts';
import { CAMERA } from './data/view.ts';
import { newGame } from './game.ts';
import { G } from './game-state.ts';
import { setSpeed } from './hud/actions.ts';
import { hotkey } from './hud/hotkeys.ts';
import { canContinue, endResult, menuOpen, msg } from './hud/state.ts';
import { cancelPlace, selectNone } from './place.ts';
import { presentReset } from './present.ts';
import { canvas } from './render.ts';
import { loadGame, type Save, saveGame } from './save.ts';
import { SIM_HZ } from './sim.ts';

export const loop = createStepLoop(SIM_HZ, 12);
const SLOT = 'quick';
const saves = createSaveSlots<Save>('bastion3d');

function enter(): void {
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
export function startGame(diff: number): void {
  newGame(diff, (Math.random() * 2 ** 31) | 0);
  enter();
  camStart();
  msg(`建造民居和伐木场发展经济，第一波尸潮 ${FIRST_WAVE / 60} 分钟后到来`, 'good');
}
/** Never rejects: storage can be missing (sandboxed iframes such as published artifacts, private windows). */
export async function quickSave(quiet = false): Promise<void> {
  if (!G.started || G.over) return;
  const ok = await saves.put(SLOT, saveGame()).then(
    () => true,
    () => false,
  );
  if (quiet) return;
  if (ok) msg(`已存档（${hotkey('quickLoad')} 读档）`, 'good');
  else msg('存档失败：浏览器不允许本地存储');
}
export async function quickLoad(): Promise<void> {
  const s = await saves.get(SLOT).catch(() => undefined);
  if (!s) return msg('没有存档');
  loadGame(s);
  enter();
  camFocus(CAMERA.startX, CAMERA.startZ);
  msg(`已读档：第 ${G.wave} 波`, 'good');
}
/** Shows the menu's continue button when a save exists. */
export async function offerContinue(): Promise<void> {
  const s = await saves.get(SLOT).catch(() => undefined);
  canContinue.value = !!s;
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') void quickSave(true);
});
