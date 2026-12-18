// Camera hotkey actions: bookmarks (Shift+F5–F8 / F5–F8), home / alert jump (Space), selection focus & follow (F).

import { BLD } from '../buildings/buildings.ts';
import { HUD } from '../data/view.ts';
import { selCenter } from '../input/selection.ts';
import { doubleTap } from '../input/selection-quick.ts';
import { newestAlert } from '../minimap/alerts.ts';
import { CAM, camFocus, camZoomTo } from '../render/camera.ts';
import { camMarkRecall, camMarkSave } from '../render/camera-bookmarks.ts';
import { following, followToggle } from '../render/camera-follow.ts';
import { spectating } from '../render/spectator.ts';
import { G } from '../sim/game-state.ts';
import { msg } from './state.ts';

/** Shift+F5–F8 stores the camera, F5–F8 goes back to it (a stored view, not a selection). */
export function camBookmark(n: number, save: boolean): void {
  if (save) {
    camMarkSave(n, CAM);
    msg(`镜头位置 ${n + 1} 已记录`);
  } else if (camMarkRecall(n, CAM)) {
    camZoomTo(CAM.tdist);
    spectating.value = false;
  } else msg(`镜头位置 ${n + 1} 为空`, 'warn');
}

/** Camera to the newest alert, else to the command center. */
export function camHome(): void {
  const hit = newestAlert(G.time);
  const to = hit ?? BLD.find((b) => b.alive && b.def.key === 'cc');
  if (to) camFocus(to.x, to.z);
}

/** Camera to the selected soldiers or buildings. */
export function focusSelection(): void {
  const c = selCenter();
  if (c) camFocus(c.x, c.z);
}

const focusTap = { id: -1, t: 0 };
/** The focus key: Shift+key, or a second tap of it, makes the camera follow the selection; Shift+key while following
 *  ends it, and so does any plain jump (`camFocus`) or manual pan. */
export function focusKey(shift: boolean): void {
  spectating.value = false;
  const was = following.value;
  const twice = doubleTap(focusTap, 0, performance.now(), HUD.groupJumpMs);
  focusSelection();
  if (shift ? !was : twice && selCenter() !== null) followToggle();
}
