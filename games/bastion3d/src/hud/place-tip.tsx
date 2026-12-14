// Placement tooltip next to the cursor: cost, buildable count, sawmill yield, why it can't be built.
import { sawWoodRate } from '../buildings/buildings.ts';
import { sawTipText } from '../buildings/place-logic.ts';
import type { BuildingDef } from '../data/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { reasonText } from '../sim/reason.ts';
import { type RichTip, type TipState, tip } from './state.ts';
import { moveTip } from './tooltip.tsx';

/** trees: sawmill preview (-1 otherwise); n: buildable footprints of a dragged line or row (-1 for one). */
type PlaceTipProps = { def: BuildingDef; n: number; trees: number; wood: number; reason: string };

function hint(def: BuildingDef): string {
  if (def.key === 'cc') return '左键在此建立基地（平地/高地均可，自动清理周边树木）· 蓝圈为初始领地';
  return '左键放置，拖动成排建造，右键取消';
}

function placeTip({ def, n, trees, wood, reason }: PlaceTipProps): RichTip {
  const lines: string[] = [];
  if (trees >= 0) lines.push(sawTipText(trees, wood, sawWoodRate(trees), ECO_TICK));
  if (!reason) lines.push(hint(def));
  const cost = n > 1 ? { gold: def.gold * n, wood: def.wood * n } : def;
  return { title: n >= 0 ? `${def.name} ×${n}` : def.name, cost, need: reason && reasonText(reason), lines };
}

/** The last tip's inputs (no def before the first one). */
const last: Omit<PlaceTipProps, 'def'> & { def: BuildingDef | null; shown: TipState | null } = {
  def: null,
  n: -2,
  trees: -1,
  wood: 0,
  reason: '',
  shown: null,
};

/** Called every frame while placing: re-renders only when the content changed, then follows the pointer. */
export function showPlaceTip(
  def: BuildingDef,
  n: number,
  trees: number,
  wood: number,
  reason: string,
  x: number,
  y: number,
): void {
  const same = last.def === def && last.n === n && last.trees === trees && last.wood === wood && last.reason === reason;
  if (!same || tip.value !== last.shown) {
    last.def = def;
    last.n = n;
    last.trees = trees;
    last.wood = wood;
    last.reason = reason;
    last.shown = { rich: placeTip({ def, n, trees, wood, reason }), anchor: null };
    tip.value = last.shown;
  }
  moveTip(x, y);
}
