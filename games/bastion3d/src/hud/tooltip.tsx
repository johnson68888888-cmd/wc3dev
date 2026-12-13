// Shared tooltip: the single instance (Tooltip, in hud.tsx) drawing the tip signal as a rich tip or an item card,
// shown after a hover delay or a touch long-press, placed inside the viewport (tooltip-place.ts).
import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { costText } from '../cost-text.ts';
import { HUD } from '../data/view.ts';
import { type ItemTip, type RichTip, type TipLine, type TipState, tip } from './state.ts';
import { placeAtBox, placeAtPoint, type Size, type TipPos } from './tooltip-place.ts';
import { uiZoom } from './ui-zoom.ts';

export type TipContent = Omit<TipState, 'anchor'>;

/** timer: pending show; hidAt: when the last tip hid (ms); held: element whose tip a long-press opened. */
const pend = { timer: 0, hidAt: Number.NEGATIVE_INFINITY, held: null as Element | null };
/** The tip element, its measured size and the last pointer position given to moveTip. */
const box = { el: null as HTMLElement | null, w: 0, h: 0, x: Number.NaN, y: Number.NaN };
const view: Size = { w: 0, h: 0 };
const at: TipPos = { x: 0, y: 0 };

function cancel(): void {
  clearTimeout(pend.timer);
  pend.timer = 0;
}

export function hideTip(): void {
  cancel();
  if (!tip.value) return;
  tip.value = null;
  pend.hidAt = performance.now();
}

function open(t: TipContent, el: Element): void {
  if (el.isConnected) tip.value = { ...t, anchor: el.getBoundingClientRect() };
}

/** Shows a tip by the hovered element after the hover delay, at once right after another tip; mouse only. */
export function showTip(t: TipContent, e: PointerEvent): void {
  if (e.pointerType !== 'mouse') return;
  const el = e.currentTarget as Element;
  cancel();
  if (tip.value || performance.now() - pend.hidAt < HUD.tipWarmMs) open(t, el);
  else pend.timer = window.setTimeout(() => open(t, el), HUD.tipDelayMs);
}

/** A rich tip getter: title, optional hotkey, description lines read when the tip opens. */
export const tipOf =
  (title: string, hotkey?: string, lines: () => readonly string[] = () => []) =>
  (): TipContent => ({ rich: { title, hotkey, lines: lines() } });

export interface TipHandlers {
  onPointerEnter: (e: PointerEvent) => void;
  onPointerLeave: () => void;
  onPointerDown: (e: PointerEvent) => void;
  onPointerUp: () => void;
  onPointerCancel: () => void;
  onClickCapture: (e: MouseEvent) => void;
}

/** Hover (mouse) and long-press (touch, pen) handlers showing get() for an element; the click ending a long-press
 *  is swallowed so holding a button to read it doesn't press it. */
export function tipHandlers(get: () => TipContent): TipHandlers {
  return {
    onPointerEnter: (e) => showTip(get(), e),
    onPointerLeave: hideTip,
    onPointerDown: (e) => {
      pend.held = null;
      if (e.pointerType === 'mouse') return;
      const el = e.currentTarget as Element;
      cancel();
      pend.timer = window.setTimeout(() => {
        pend.held = el;
        open(get(), el);
      }, HUD.tipHoldMs);
    },
    onPointerUp: () => {
      if (pend.held) hideTip();
      else cancel();
    },
    onPointerCancel: hideTip,
    onClickCapture: (e) => {
      if (pend.held !== e.currentTarget) return;
      pend.held = null;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
  };
}

/** `p` is in viewport px; #hud's zoom (界面缩放) scales the tip's own insets, so divide by it. */
function put(el: HTMLElement, p: TipPos): void {
  el.style.left = `${p.x / uiZoom()}px`;
  el.style.top = `${p.y / uiZoom()}px`;
}

function measureView(): Size {
  view.w = innerWidth;
  view.h = innerHeight;
  return view;
}

/** Puts a free tip beside the pointer; writes styles only when the position changed. */
export function moveTip(px: number, py: number): void {
  const el = box.el;
  if (!el || (px === box.x && py === box.y)) return;
  box.x = px;
  box.y = py;
  put(el, placeAtPoint(px, py, box, measureView(), HUD.tipCursor, HUD.tipGap, at));
}

const lineCls = (l: TipLine): string => (l.on === false ? `tl ${l.kind} off` : `tl ${l.kind}`);

/** An item tip: title in its quality colour over the rule, subtitle, stat and effect lines, the compare block, then
 *  how it works and sells (flavour lines) in the footer. */
function ItemCard({ m }: { m: ItemTip }): JSX.Element {
  const body = m.lines.filter((l) => l.kind !== 'flavour');
  const foot = m.lines.filter((l) => l.kind === 'flavour');
  return (
    <div class="itip">
      <TipHead title={m.title} look={m.look} />
      <div class="sub">{m.sub}</div>
      {body.map((l, i) => (
        // lines never reorder while shown
        <div key={i} class={lineCls(l)}>
          {l.text}
        </div>
      ))}
      {m.vs && (
        <div class="vs">
          <small>对比 {m.vs.name}</small>
          {m.vs.rows.length === 0 && <div class="tl flavour">属性相同</div>}
          {m.vs.rows.map((r) => (
            <div key={r.text} class={r.good ? 'up' : 'down'}>
              {r.text}
            </div>
          ))}
        </div>
      )}
      {foot.length > 0 && (
        <footer>
          {foot.map((l, i) => (
            <div key={i}>{l.text}</div>
          ))}
        </footer>
      )}
    </div>
  );
}

/** Title and key cap over the rule with its diamond. */
function TipHead({ title, cap, look }: { title: string; cap?: string; look?: string }): JSX.Element {
  return (
    <>
      <header class="th">
        <b class={look}>{title}</b>
        {cap && <kbd class="cap">{cap}</kbd>}
      </header>
      <i class="rule" />
    </>
  );
}

function RichCard({ r }: { r: RichTip }): JSX.Element {
  return (
    <>
      <TipHead title={r.title} cap={r.hotkey} />
      {r.sub && <div class={r.sub.tone ? `sub ${r.sub.tone}` : 'sub'}>{r.sub.text}</div>}
      {r.cost && <div class="cost">{costText(r.cost, true)}</div>}
      {r.need && <div class="need">{r.need}</div>}
      {r.lines?.map((l, i) => (
        // lines never reorder while shown
        <div key={i}>{l}</div>
      ))}
      {r.rows && (
        <dl class="tgrid">
          {r.rows.map((x) => (
            <div key={x.k}>
              <dt>{x.k}</dt>
              <dd class={x.good ? 'up' : undefined}>{x.v}</dd>
            </div>
          ))}
        </dl>
      )}
      {r.foot && <footer>{r.foot}</footer>}
    </>
  );
}

/** Anchored tips sit above their element (below when there is no room); free tips follow moveTip. */
export function Tooltip(): JSX.Element {
  const t = tip.value;
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    box.el = el;
    if (!el || !t) return;
    const r = el.getBoundingClientRect();
    box.w = r.width;
    box.h = r.height;
    if (t.anchor) put(el, placeAtBox(t.anchor, box, measureView(), HUD.tipGap, at));
    else if (!Number.isNaN(box.x)) {
      // re-place at the last pointer position with the new size
      const { x, y } = box;
      box.x = Number.NaN;
      moveTip(x, y);
    }
  }, [t]);
  return (
    <div id="tip" ref={ref} hidden={!t}>
      {t?.item ? <ItemCard m={t.item} /> : t?.rich && <RichCard r={t.rich} />}
    </div>
  );
}
