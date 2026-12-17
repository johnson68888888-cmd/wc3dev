// An inventory wish affects future loot. Boss offers remain available while fighting and can be folded.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { LEGEND, type LegendKey, SIGNATURE } from '../data/legend.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { report } from './actions.ts';
import { Icon } from './icons/icon.tsx';
import { legendText } from './legend-text.ts';
import { tick } from './state.ts';

function options(keys: readonly LegendKey[], wish: LegendKey | null, choose: (k: LegendKey) => void): JSX.Element[] {
  return keys.map((k) => (
    <button
      type="button"
      key={k}
      class="legend-option"
      aria-pressed={wish === k}
      data-key={k}
      onClick={() => choose(k)}
    >
      <Icon name={`leg:${k}`} frame={4} />
      <span>
        <b>
          {LEGEND[k].name}
          {k === wish ? ' · 心愿' : ''}
        </b>
        {legendText(k)}
      </span>
    </button>
  ));
}
export function WishButton(): JSX.Element {
  tick.value;
  const [open, toggle] = useState(false);
  const wish = G.loot.wish;
  const select = (k: LegendKey) => {
    report(command({ t: 'wish', key: k === wish ? null : k }));
    toggle(false);
  };
  return (
    <>
      <button type="button" class="sort" data-wish="" onClick={() => toggle(!open)}>
        {wish ? `心愿 · ${LEGEND[wish].name}` : '设心愿'}
      </button>
      {open && (
        <div class="workshop wish">
          <strong>本命心愿 · 橙装权重 ×3</strong>
          <small>选择一件，首领奖励必入选。再点取消。</small>
          {options(SIGNATURE[G.hero.kind], wish, select)}
          <button type="button" onClick={() => toggle(false)}>
            收起
          </button>
        </div>
      )}
    </>
  );
}
export function BossChoice(): JSX.Element | null {
  tick.value;
  const [fold, toggle] = useState(0);
  const row = G.loot.offers[0];
  if (!row || G.over) return null;
  const take = (key: LegendKey) => report(command({ t: 'wish', key, offer: row.id }));
  return (
    <div class="hud workshop boss-choice">
      <button type="button" onClick={() => toggle(fold === row.id ? 0 : row.id)}>
        <strong>传奇三选一 · {row.lv} 级</strong>
        {fold === row.id ? '展开' : '稍后'}
      </button>
      {fold !== row.id && (
        <>
          <small>
            战斗继续 · {G.hero.slot < 0 ? '落在击杀处' : '选中落在英雄脚下'} · 待选 {G.loot.offers.length} 件
          </small>
          {options(row.keys, row.wish, take)}
        </>
      )}
    </div>
  );
}
