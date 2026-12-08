// Small HUD pieces: messages, tooltip (text or an item card), boss bar, loot banner, box select rectangle, touch
// placement confirm bar.
import { clamp } from '@wc3dev/core';
import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { HUD } from '../data/view.ts';
import { cancelPlace, commitPlace, place } from '../place.ts';
import { focusGame } from './actions.ts';
import { Icon } from './icons/icon.tsx';
import {
  bossHp,
  bossShown,
  type ItemTip,
  lootBanner,
  msgs,
  refresh,
  selBox,
  tip,
  tipElement,
  touchConfirm,
} from './state.ts';

export function Messages(): JSX.Element {
  return (
    <div id="msgs" class="hud">
      {msgs.value.map((m) => (
        <div key={m.id} class={`msg ${m.cls}`} style={m.fading ? { opacity: 0 } : undefined}>
          {m.text}
        </div>
      ))}
    </div>
  );
}

/** An item tip: icon and title in its quality colour, subtitle, coloured lines, then the compare block. */
function ItemCard({ m }: { m: ItemTip }): JSX.Element {
  return (
    <div class="itip">
      <header>
        <Icon {...m.icon} />
        <div>
          <b class={m.look}>{m.title}</b>
          <small>{m.sub}</small>
        </div>
      </header>
      {m.lines.map((l, i) => (
        // lines never reorder while shown
        <div key={i} class={l.on === false ? `tl ${l.kind} off` : `tl ${l.kind}`}>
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
    </div>
  );
}

/** Anchored tips sit above their element (below when there is no room); free tips are moved by the caller
 *  (moveTip). */
export function Tip(): JSX.Element {
  const t = tip.value;
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    tipElement(ref.current);
    const el = ref.current;
    const r = t?.anchor;
    if (!el || !r) return;
    const above = r.top - el.offsetHeight - HUD.tipGap;
    el.style.left = `${clamp(r.left, HUD.tipGap, innerWidth - HUD.tipRoom)}px`;
    el.style.top = `${above >= HUD.tipGap ? above : r.bottom + HUD.tipGap}px`;
  }, [t]);
  return (
    <div id="tip" ref={ref} hidden={!t}>
      {t?.item ? <ItemCard m={t.item} /> : t?.body}
    </div>
  );
}

export function BossBar(): JSX.Element {
  return (
    <div id="bossbar" class="hud" hidden={!bossShown.value}>
      <div class="name">尸王</div>
      <div class="bar">
        <div class="fill" style={{ width: `${(100 * bossHp.value).toFixed(1)}%` }} />
      </div>
    </div>
  );
}

/** A great drop: its name across the screen, and a flash in its colour (skipped when one flashed just before). */
export function LootBanner(): JSX.Element | null {
  const b = lootBanner.value;
  if (!b) return null;
  return (
    <>
      {b.flash && <div key={`f${b.id}`} id="loot-flash" class={b.look} />}
      <div key={b.id} id="loot-banner" class={`hud ${b.look}`} onAnimationEnd={() => (lootBanner.value = null)}>
        <small>{b.look === 'set' ? '套装' : b.look === 'q4' ? '传奇掉落' : '史诗掉落'}</small>
        {b.name}
      </div>
    </>
  );
}

export function SelBox(): JSX.Element | null {
  const b = selBox.value;
  // Preact 11 adds no 'px' to numbers
  return b && <div id="box" style={{ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` }} />;
}

export function TouchConfirm(): JSX.Element {
  const c = touchConfirm.value;
  const ok = (): void => {
    if (place.key) commitPlace();
    refresh();
    focusGame();
  };
  const no = (): void => {
    cancelPlace();
    refresh();
    focusGame();
  };
  return (
    <div id="tconf" class="hud" hidden={!c}>
      <button type="button" class="bev" id="t-no" onClick={no}>
        取消
      </button>
      <button type="button" class="bev" id="t-ok" disabled={!c?.ok} onClick={ok}>
        {c && c.n >= 0 ? `建造 ×${c.n}` : '建造'}
      </button>
    </div>
  );
}
