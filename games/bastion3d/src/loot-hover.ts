// Mouse over an item on the ground: its gem lights up (loot-view.ts) and the item tip follows the pointer.

import { input } from './camera.ts';
import { type Drop, G } from './game-state.ts';
import { compareTarget, gearTip } from './hud/gear-text.ts';
import { aim, SESSION, type TipState, tip } from './hud/state.ts';
import { hideTip, moveTip } from './hud/tooltip.tsx';
import { LOOT_SHOW } from './loot-view.ts';
import { dropAt } from './picking.ts';
import { carryCheck } from './pickup.ts';
import { place } from './place.ts';
import { reasonText } from './reason.ts';

let mine: TipState | null = null;

/** The drop under the mouse, or -1: none while touching, placing, aiming or while another tip shows. */
function hovered(): number {
  const p = input.pointer;
  if (!SESSION.started || p.touch || !p.inside || place.key || aim.value) return -1;
  if (tip.value && tip.value !== mine) return -1;
  return dropAt(p.x, p.y);
}

/** Per frame: which item the mouse is over; its tip is rebuilt only when that changes. */
export function lootHoverUpdate(): void {
  const k = hovered();
  const d = k >= 0 ? (G.loot.drops[k] as Drop) : null;
  const id = d ? d.id : -1;
  if (id !== LOOT_SHOW.hover) {
    LOOT_SHOW.hover = id;
    if (mine && tip.value === mine) hideTip();
    mine = null;
    if (d) {
      const block = reasonText(carryCheck(d.gear));
      mine = { item: gearTip(d.gear, compareTarget(d.gear, G.hero.items), block || '右键拾取'), anchor: null };
      tip.value = mine;
    }
  }
  if (mine) moveTip(input.pointer.x, input.pointer.y);
}
