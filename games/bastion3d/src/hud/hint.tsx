// Hint callout: a dismissible note with an arrow beside the HUD element it explains; never blocks the game.
import type { JSX } from 'preact';
import { hintDismiss, hintShown } from '../hints.ts';
import { tick } from './state.ts';

const GAP = 12;
const MARGIN = 150;

export function Hint(): JSX.Element | null {
  const h = hintShown.value;
  if (!h) return null;
  tick.value; // re-measure with the HUD refresh: the target may move
  const r = (document.querySelector(h.target) ?? document.querySelector('#console'))?.getBoundingClientRect();
  if (!r) return null;
  const x = Math.min(Math.max(r.left + r.width / 2, MARGIN), innerWidth - MARGIN);
  const pos =
    h.side === 'above'
      ? { left: `${x}px`, bottom: `${innerHeight - r.top + GAP}px` }
      : { left: `${x}px`, top: `${r.bottom + GAP}px` };
  const arrow = `${r.left + r.width / 2 - x}px`;
  return (
    <div id="hint" class={`frame ${h.side}`} role="status" data-hint={h.id} style={{ ...pos, '--arrow': arrow }}>
      <p>{h.text}</p>
      <button type="button" class="bev" aria-label="关闭提示" onClick={hintDismiss}>
        知道了
      </button>
    </div>
  );
}
