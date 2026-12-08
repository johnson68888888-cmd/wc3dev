// Placement tooltip next to the cursor: cost, buildable count, sawmill yield, why it can't be built.

import type { JSX } from 'preact';
import { sawWoodRate } from '../buildings.ts';
import { input } from '../camera.ts';
import { costText } from '../cost-text.ts';
import type { BuildingDef } from '../data/buildings.ts';
import { ECO_TICK } from '../data/game.ts';
import { reasonText } from '../reason.ts';
import { moveTip, type TipState, tip } from './state.ts';

/** trees: sawmill preview (-1 otherwise); n: buildable footprints of a dragged line or row (-1 for one). */
type PlaceTipProps = { def: BuildingDef; n: number; trees: number; reason: string };

function hint(def: BuildingDef): string {
  if (input.pointer.touch) return `单指拖动成${def.wall ? '线' : '排'}，点「建造」确认`;
  return '左键放置，拖动成排建造，右键取消';
}

function PlaceTip({ def, n, trees, reason }: PlaceTipProps): JSX.Element {
  return (
    <>
      <b>{def.name}</b>　{costText(def, true)}
      {n >= 0 ? ` ×${n}` : ''}
      {trees >= 0 && (
        <>
          <br />
          可用树木 {trees} 棵 → 每 {ECO_TICK} 秒 +{sawWoodRate(trees)} 木
        </>
      )}
      <br />
      {reason ? <span style={{ color: 'var(--blood)' }}>{reasonText(reason)}</span> : hint(def)}
    </>
  );
}

/** The last tip's inputs (no def before the first one). */
const last: Omit<PlaceTipProps, 'def'> & { def: BuildingDef | null; shown: TipState | null } = {
  def: null,
  n: -2,
  trees: -1,
  reason: '',
  shown: null,
};

/** Called every frame while placing: re-renders only when the content changed, then follows the pointer. */
export function showPlaceTip(def: BuildingDef, n: number, trees: number, reason: string, x: number, y: number): void {
  const same = last.def === def && last.n === n && last.trees === trees && last.reason === reason;
  if (!same || tip.value !== last.shown) {
    last.def = def;
    last.n = n;
    last.trees = trees;
    last.reason = reason;
    last.shown = { body: <PlaceTip def={def} n={n} trees={trees} reason={reason} />, anchor: null };
    tip.value = last.shown;
  }
  moveTip(x, y);
}
