// Mouse over a building in the world: its tip (hud/building-hover-text.ts) follows the pointer; view only.
import { bBurning } from './building-fire.ts';
import { input, pointerOnWorld } from './camera.ts';
import { buildingHoverText } from './hud/building-hover-text.ts';
import { aim, SESSION, type TipState, tip } from './hud/state.ts';
import { hideTip, moveTip } from './hud/tooltip.tsx';
import { buildingAt, soldierAt, zombieHover } from './picking.ts';
import { place } from './place.ts';

const HOVER_REFRESH_FRAMES = 8;
const MUTE_MS = 250;
let mine: TipState | null = null;
let shown = '';
let mutedUntil = 0;
let frame = 0;
const last = { x: -1, y: -1 };

/** A mouse gesture is running (box select, pan, order): no tip until it has been quiet for MUTE_MS. */
export function muteBuildingHover(): void {
  mutedUntil = performance.now() + MUTE_MS;
}

function clear(): void {
  if (mine && tip.value === mine) hideTip();
  mine = null;
  shown = '';
}

/** Per frame: the building under the mouse (looked up when the pointer moved, else every few frames: its heat
 *  changes); none while touching, placing, aiming, dragging or while another tip shows. */
export function buildingHoverUpdate(): void {
  const p = input.pointer;
  const blocked =
    !SESSION.started ||
    p.touch ||
    !p.inside ||
    input.locked ||
    !pointerOnWorld() ||
    performance.now() < mutedUntil ||
    !!place.key ||
    !!aim.value;
  if (blocked || (tip.value && tip.value !== mine)) {
    clear();
    return;
  }
  const moved = p.x !== last.x || p.y !== last.y;
  if (!moved && ++frame % HOVER_REFRESH_FRAMES !== 0) {
    if (mine) moveTip(p.x, p.y);
    return;
  }
  last.x = p.x;
  last.y = p.y;
  const b = soldierAt(p.x, p.y) || zombieHover(p.x, p.y) >= 0 ? null : buildingAt(p.x, p.y);
  if (!b?.alive) {
    clear();
    return;
  }
  const rich = buildingHoverText(b, bBurning(b));
  const text = `${rich.title}|${rich.lines?.join('|')}`;
  if (text !== shown) {
    shown = text;
    mine = { rich, anchor: null };
    tip.value = mine;
  }
  moveTip(p.x, p.y);
}
