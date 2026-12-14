// Hint callout: a dismissible note with an arrow beside the HUD element it explains; never blocks the game.
import type { JSX } from 'preact';
import { hintDismiss, hintShown } from '../app/hints.ts';
import { tick } from './state.ts';
import { uiZoom } from './ui-zoom.ts';

const GAP = 12;
const MARGIN = 150;
/** The console's crest plate rides this far above its top edge (bottom.css #console::before). */
const CREST = 15;

export function Hint(): JSX.Element | null {
  const h = hintShown.value;
  if (!h) return null;
  tick.value; // re-measure with the HUD refresh: the target may move
  const r = (document.querySelector(h.target) ?? document.querySelector('#console'))?.getBoundingClientRect();
  if (!r) return null;
  // r is in viewport px; #hud's zoom (界面缩放) scales this element's insets, so they are divided by it
  const s = uiZoom();
  // a bubble above a target inside the console must clear the console band (and its crest), not just the target
  const top = Math.min(r.top, (document.querySelector('#console')?.getBoundingClientRect().top ?? r.top) - CREST);
  const x = Math.min(Math.max(r.left + r.width / 2, MARGIN * s), innerWidth - MARGIN * s);
  const pos =
    h.side === 'above'
      ? { left: `${x / s}px`, bottom: `${(innerHeight - top) / s + GAP}px` }
      : { left: `${x / s}px`, top: `${r.bottom / s + GAP}px` };
  const arrow = `${(r.left + r.width / 2 - x) / s}px`;
  return (
    <div id="hint" class={`frame ${h.side}`} role="status" data-hint={h.id} style={{ ...pos, '--arrow': arrow }}>
      <p>{h.text}</p>
      <button type="button" class="bev" aria-label="关闭提示" onClick={hintDismiss}>
        知道了
      </button>
    </div>
  );
}
