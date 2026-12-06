// Small HUD pieces: messages, tooltip, boss bar, touch placement confirm bar.
import { clamp } from '@wc3dev/core';
import type { JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';
import { cancelPlace, commitPlace, place } from '../place.ts';
import { focusGame } from './actions.ts';
import { bossShown, msgs, refresh, TIP_ROOM, tip, tipElement, touchConfirm } from './state.ts';

/** Gap between an anchored tooltip and its element, and the screen's left edge, px. */
const TIP_GAP = 8;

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

/** Anchored tips sit above their element; free tips are moved by the caller (moveTip). */
export function Tip(): JSX.Element {
  const t = tip.value;
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    tipElement(ref.current);
    const el = ref.current;
    const r = t?.anchor;
    if (!el || !r) return;
    el.style.left = `${clamp(r.left, TIP_GAP, innerWidth - TIP_ROOM)}px`;
    el.style.top = `${r.top - el.offsetHeight - TIP_GAP}px`;
  }, [t]);
  return (
    <div id="tip" ref={ref} hidden={!t}>
      {t?.body}
    </div>
  );
}

/** The fill width is written every frame by boss-view.ts. */
export function BossBar(): JSX.Element {
  return (
    <div id="bossbar" class="hud" hidden={!bossShown.value}>
      <div class="name">尸王</div>
      <div class="bar">
        <div class="fill" id="v-boss" />
      </div>
    </div>
  );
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
      <button type="button" id="t-no" onClick={no}>
        取消
      </button>
      <button type="button" id="t-ok" disabled={!c?.ok} onClick={ok}>
        {c && c.n >= 0 ? `建造 ×${c.n}` : '建造'}
      </button>
    </div>
  );
}
