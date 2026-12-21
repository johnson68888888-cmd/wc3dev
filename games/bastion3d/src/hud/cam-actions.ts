// Camera hotkey actions: bookmarks (Shift+F5–F8 / F5–F8), home / alert jump (Space), selection focus & follow (F).

import { BLD, type Building } from '../buildings/buildings.ts';
import { damagedBuildings } from '../buildings/repair.ts';
import { HUD } from '../data/view.ts';
import { t } from '../i18n/t.ts';
import { selCenter } from '../input/selection.ts';
import { doubleTap } from '../input/selection-quick.ts';
import { newestAlert } from '../minimap/alerts.ts';
import { CAM, camFocus, camZoomTo } from '../render/camera.ts';
import { camMarkRecall, camMarkSave } from '../render/camera-bookmarks.ts';
import { following, followToggle } from '../render/camera-follow.ts';
import { spectating } from '../render/spectator.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { Z, ZSTATE } from '../zombies/zombies.ts';
import { msg } from './state.ts';

/** Shift+F5–F8 stores the camera, F5–F8 goes back to it (a stored view, not a selection). */
export function camBookmark(n: number, save: boolean): void {
  if (save) {
    camMarkSave(n, CAM);
    msg(t`镜头位置 ${n + 1} 已记录`);
  } else if (camMarkRecall(n, CAM)) {
    camZoomTo(CAM.tdist);
    spectating.value = false;
  } else msg(t`镜头位置 ${n + 1} 为空`, 'warn');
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

const cycleIdx: Record<string, number> = {};
function jumpCycle(tag: string, list: readonly Building[], empty: string): void {
  if (!list.length) {
    msg(empty, 'warn');
    return;
  }
  const i = (cycleIdx[tag] ?? 0) % list.length;
  cycleIdx[tag] = i + 1;
  spectating.value = false;
  camFocus(list[i].x, list[i].z);
}

const ownBuildings = (pred: (b: Building) => boolean): Building[] =>
  BLD.filter((b) => b.f === HUMAN && b.alive && pred(b));

/** Cycles camera across gold-producing buildings (houses, docks, CC). */
export function jumpGold(): void {
  jumpCycle(
    'gold',
    ownBuildings((b) => (b.st.ig ?? b.def.ig ?? 0) > 0),
    t`暂无产金建筑`,
  );
}

/** Cycles camera across sawmills (falling back to any wood-producing building). */
export function jumpWood(): void {
  const saws = ownBuildings((b) => b.def.key === 'saw');
  jumpCycle('wood', saws.length ? saws : ownBuildings((b) => (b.st.iw ?? b.def.iw ?? 0) > 0), t`暂无产木建筑`);
}

/** Cycles camera across houses and barracks (falling back to any pop-providing building). */
export function jumpPop(): void {
  const list = ownBuildings((b) => b.def.key === 'house' || b.def.key === 'barracks');
  jumpCycle('pop', list.length ? list : ownBuildings((b) => (b.def.pop ?? 0) > 0), t`暂无民居或兵营`);
}

/** Focuses camera on the living zombie closest to the command center (active threats preferred). */
export function jumpThreat(): void {
  const cc = BLD.find((b) => b.f === HUMAN && b.alive && b.def.key === 'cc');
  const cx = cc?.x ?? 0;
  const cz = cc?.z ?? 0;
  let best = -1;
  let bestActive = false;
  let bestD2 = Number.POSITIVE_INFINITY;
  for (let i = 0; i < Z.n; i++) {
    const st = Z.state[i];
    if (st === ZSTATE.dying) continue;
    const active = st === ZSTATE.active;
    if (bestActive && !active) continue;
    const dx = Z.x[i] - cx;
    const dz = Z.z[i] - cz;
    const d2 = dx * dx + dz * dz;
    if ((active && !bestActive) || d2 < bestD2) {
      best = i;
      bestActive = active;
      bestD2 = d2;
    }
  }
  if (best < 0) {
    msg(t`当前场上没有存活僵尸`, 'warn');
    return;
  }
  spectating.value = false;
  camFocus(Z.x[best], Z.z[best]);
}

/** Cycles camera across damaged buildings waiting for repair. */
export function jumpDamaged(): void {
  jumpCycle('damaged', damagedBuildings(), t`所有建筑完好`);
}
