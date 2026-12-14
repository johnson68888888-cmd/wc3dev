// Dawn wave-boon 3-choice overlay (boons.ts): lets the player pick one of three WC3 decrees after each night.
// Keys 1 / 2 / 3 pick a card; clicks and keys are ignored for HUD.boonArmMs after it appears (no stray pick).
import { interceptKeys } from '@wc3dev/input';
import type { JSX } from 'preact';
import { useEffect, useRef } from 'preact/hooks';
import { boonKeyIndex } from '../app/boon-hold.ts';
import { PREFS } from '../app/prefs.ts';
import { BOONS } from '../data/boons.ts';
import { HUD } from '../data/view.ts';
import { G } from '../sim/game-state.ts';
import { focusGame, pickBoon } from './actions.ts';
import { hotkeysBlocked } from './esc.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { gameMenu, menuOpen, SESSION, tick } from './state.ts';

export function BoonModal(): JSX.Element | null {
  void tick.value;
  if (G.over || SESSION.replay || !G.boonOffer.length) return null;
  return <BoonBar />;
}

function BoonBar(): JSX.Element {
  const shownAt = useRef(performance.now());
  const pick = (i: number): void => {
    if (performance.now() - shownAt.current < HUD.boonArmMs || i >= G.boonOffer.length) return;
    pickBoon(i);
    focusGame();
  };
  useEffect(
    () =>
      interceptKeys((e) => {
        const i = boonKeyIndex(e.code);
        if (i < 0 || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
        if (hotkeysBlocked(gameMenu.value, menuOpen.value)) return false;
        if (!e.repeat) pick(i);
        return true;
      }),
    [],
  );
  return (
    <section id="boon-bar" class="hud frame" aria-label="黎明战局敕令三选一">
      <div class="boon-head">
        <span class="boon-tag">黎明战局敕令</span>
        <small>三选一 · 按 1 / 2 / 3 选择{PREFS.pauseOnBoon ? ' · 战局已暂停' : ''}</small>
      </div>
      <div class="boon-grid">
        {G.boonOffer.map((key, i) => {
          const d = BOONS[key];
          const stacks = G.boons[key] ?? 0;
          return (
            <button key={key} type="button" class="boon-card bev" data-boon={key} onClick={() => pick(i)}>
              <kbd class="boon-hk">{i + 1}</kbd>
              <div class="boon-ic">
                <Icon name={d.icon as IconName} frame={3} />
              </div>
              <div class="boon-body">
                <div class="boon-name">
                  {d.name}
                  {stacks > 0 && <em class="boon-stk">×{stacks}</em>}
                </div>
                <div class="boon-desc">{d.desc}</div>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
