// Mouse over a building or a neutral landmark in the world: its tip follows the pointer; view only.
import { bBurning } from '../fire/building-fire.ts';
import { buildingHoverText } from '../hud/building-hover-text.ts';
import { domainLines, siteHoverText } from '../hud/site-hover-text.ts';
import { aim, type RichTip, SESSION, type TipState, tip } from '../hud/state.ts';
import { hideTip, moveTip } from '../hud/tooltip.tsx';
import { placeUnder } from '../input/building-pick.ts';
import { soldierAt, zombieHover } from '../input/picking.ts';
import { input, pointerOnWorld } from '../render/camera.ts';
import { LAYER, siteName } from '../scenario/layer-gen.ts';
import { G } from '../sim/game-state.ts';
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

/** Tip of what is drawn nearest under the pointer: a body in front has none. */
function tipAt(x: number, y: number): RichTip | null {
  if (soldierAt(x, y) || zombieHover(x, y) >= 0) return null;
  const { b, site } = placeUnder(x, y);
  if (b) return buildingHoverText(b, bBurning(b));
  const d = LAYER.doc?.sites[site];
  return d ? siteHoverText(siteName(site), d, !!G.scn.own[site], domainLines(site)) : null;
}

/** Per frame: the building or landmark under the mouse (looked up when the pointer moved, else every few frames: its
 * heat
 *  changes); none while placing, aiming, dragging or while another tip shows. */
export function buildingHoverUpdate(): void {
  const p = input.pointer;
  const blocked =
    !SESSION.started ||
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
  const rich = tipAt(p.x, p.y);
  if (!rich) {
    clear();
    return;
  }
  const text = `${rich.title}|${rich.lines?.join('|')}`;
  if (text !== shown) {
    shown = text;
    mine = { rich, anchor: null };
    tip.value = mine;
  }
  moveTip(p.x, p.y);
}
