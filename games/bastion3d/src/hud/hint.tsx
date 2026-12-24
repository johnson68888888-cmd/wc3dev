// Hint callout: a dismissible note with an arrow beside the HUD element it explains; never blocks the game.
import type { JSX } from 'preact';
import { hintDismiss, hintShown } from '../app/hints.ts';
import { t } from '../i18n/t.ts';
import { tick } from './state.ts';
import { uiZoom } from './ui-zoom.ts';

const GAP = 12;
const MARGIN = 150;
/** The console's crest plate rides this far above its top edge (bottom.css #console::before). */
const CREST = 41;

/** Keep the bubble clear of both central overlays, including the second boss row.
 *  A target at the top may have no space above it. Try either flank, then clear the entire stack. */
function below(center: number, top: number, s: number): { x: number; y: number } {
  let x = center;
  let y = top;
  const half = MARGIN * s;
  const gap = GAP * s;
  for (const el of document.querySelectorAll('#c-wave,#b-call-wave,#bossbar:not([hidden]),#fiendbars')) {
    const r = el.getBoundingClientRect();
    if (!r.width || y >= r.bottom + gap || x + half <= r.left - gap || x - half >= r.right + gap) continue;
    const left = r.left - gap - half;
    const right = r.right + gap + half;
    if (x < r.left && left >= half) x = left;
    else if (x > r.right && right <= innerWidth - half) x = right;
    else y = r.bottom + gap;
  }
  return { x, y };
}

export function Hint(): JSX.Element | null {
  const h = hintShown.value;
  if (!h) return null;
  tick.value; // re-measure with the HUD refresh: the target may move
  const r = (document.querySelector(h.target) ?? document.querySelector('#console'))?.getBoundingClientRect();
  if (!r) return null;
  // r is in viewport px; #hud's zoom (界面缩放) scales this element's insets, so they are divided by it
  const s = uiZoom();
  // a bubble above a target inside the console must clear the console band (and its crest), not just the target
  const top = Math.min(r.top, (document.querySelector('#console')?.getBoundingClientRect().top ?? r.top) - CREST * s);
  // Reserve the outer third of the card for the category rail even if selection changes while the hint is open.
  const anchor = h.target === '#card' ? r.left + r.width / 6 : r.left + r.width / 2;
  const center = Math.min(Math.max(anchor, MARGIN * s), innerWidth - MARGIN * s);
  const { x, y } = h.side === 'above' ? { x: center, y: 0 } : below(center, r.bottom + GAP * s, s);
  const pos =
    h.side === 'above'
      ? { left: `${x / s}px`, bottom: `${(innerHeight - top) / s + GAP}px` }
      : { left: `${x / s}px`, top: `${y / s}px` };
  const arrow = `${Math.max(-MARGIN + GAP, Math.min(MARGIN - GAP, (r.left + r.width / 2 - x) / s))}px`;
  return (
    <div id="hint" class={`frame ${h.side}`} role="status" data-hint={h.id} style={{ ...pos, '--arrow': arrow }}>
      <p>{h.text}</p>
      <button type="button" class="bev" aria-label={t`关闭提示`} onClick={hintDismiss}>
        {t`知道了`}
      </button>
    </div>
  );
}
