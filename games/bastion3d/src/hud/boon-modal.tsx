// Dawn wave-boon 3-choice overlay (boons.ts): lets the player pick one of three WC3 decrees after each night.
import type { JSX } from 'preact';
import { BOONS } from '../data/boons.ts';
import { G } from '../game-state.ts';
import { focusGame, pickBoon } from './actions.ts';
import { Icon, type IconName } from './icons/icon.tsx';
import { SESSION, tick } from './state.ts';

export function BoonModal(): JSX.Element | null {
  void tick.value;
  if (G.over || SESSION.replay || !G.boonOffer.length) return null;
  return (
    <section id="boon-bar" class="hud frame" aria-label="黎明战局敕令三选一">
      <div class="boon-head">
        <span class="boon-tag">黎明战局敕令</span>
        <small>三选一 · 永久强化本局战力</small>
      </div>
      <div class="boon-grid">
        {G.boonOffer.map((key, i) => {
          const d = BOONS[key];
          const stacks = G.boons[key] ?? 0;
          return (
            <button
              key={key}
              type="button"
              class="boon-card bev"
              data-boon={key}
              onClick={() => {
                pickBoon(i);
                focusGame();
              }}
            >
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
