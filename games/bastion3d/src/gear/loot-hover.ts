// Mouse over an item on the ground: its gem lights up (loot-view.ts) and the item tip follows the pointer.

import { place } from '../buildings/place.ts';
import { LOOT_VIEW } from '../data/view.ts';
import { compareTarget, gearTip } from '../hud/gear-text.ts';
import { aim, SESSION, type TipState, tip } from '../hud/state.ts';
import { hideTip, moveTip } from '../hud/tooltip.tsx';
import { dropAt } from '../input/picking.ts';
import { input, pointerOnWorld } from '../render/camera.ts';
import { createGate } from '../render/change-gate.ts';
import { camera } from '../render/render.ts';
import { type Drop, G } from '../sim/game-state.ts';
import { reasonText } from '../sim/reason.ts';
import { LOOT_SHOW } from './loot-view.ts';
import { carryCheck } from './pickup.ts';

let mine: TipState | null = null;

const REFRESH_FRAMES = 8;
const KEY_POINTER = 0;
const KEY_DROPS = 18;
const gate = createGate(22);
let frame = 0;
let cached = -1;

/** dropAt re-run only when the pointer, the camera or the drop set changed (or every REFRESH_FRAMES frames). */
function search(x: number, y: number): number {
  const key = gate.key;
  const drops = G.loot.drops;
  const n = Math.min(drops.length, LOOT_VIEW.max);
  let sx = 0;
  let sz = 0;
  for (let i = 0; i < n; i++) {
    sx += (drops[i] as Drop).x;
    sz += (drops[i] as Drop).z;
  }
  key[KEY_POINTER] = x;
  key[KEY_POINTER + 1] = y;
  const m = camera.matrixWorldInverse.elements;
  for (let i = 0; i < 16; i++) key[2 + i] = m[i] as number;
  key[KEY_DROPS] = drops.length;
  key[KEY_DROPS + 1] = n > 0 ? (drops[n - 1] as Drop).id : 0;
  key[KEY_DROPS + 2] = sx;
  key[KEY_DROPS + 3] = sz;
  if (gate.changed() || ++frame % REFRESH_FRAMES === 0) cached = dropAt(x, y);
  return cached;
}

/** The drop under the mouse, or -1: none while placing, aiming or while another tip shows. */
function hovered(): number {
  const p = input.pointer;
  if (!SESSION.started || !p.inside || !pointerOnWorld() || place.key || aim.value) return -1;
  if (tip.value && tip.value !== mine) return -1;
  return search(p.x, p.y);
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
      mine = {
        item: gearTip(d.gear, compareTarget(d.gear, G.hero.items), block || '点击名牌或右键拾取'),
        anchor: null,
      };
      tip.value = mine;
    }
  }
  if (mine) moveTip(input.pointer.x, input.pointer.y);
}
