// An inventory wish affects future loot. Boss offers remain available while fighting and can be folded.
import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { LEGEND, type LegendKey, SIGNATURE } from '../data/legend.ts';
import { t } from '../i18n/t.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { report } from './actions.ts';
import { closeHeroDrawer, toggleHeroDrawer } from './forge-panel.tsx';
import { Icon } from './icons/icon.tsx';
import { legendText } from './legend-text.ts';
import { heroDrawer, msgLogOpen, tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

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
          {k === wish ? t` · 心愿` : ''}
        </b>
        {legendText(k)}
      </span>
    </button>
  ));
}
export function WishButton(): JSX.Element {
  tick.value;
  const open = heroDrawer.value === 'wish';
  const wish = G.loot.wish;
  const select = (k: LegendKey) => {
    report(command({ t: 'wish', key: k === wish ? null : k }));
    closeHeroDrawer();
  };
  return (
    <>
      <button
        type="button"
        class="sort"
        data-wish=""
        aria-expanded={open}
        onClick={() => toggleHeroDrawer('wish')}
        {...tipHandlers(
          tipOf(wish ? t`本命心愿（已设）` : t`设心愿`, undefined, () => [
            t`选择心仪传奇装备，橙装掉落权重 ×3 且首领奖励必入选（Esc 关闭）`,
          ]),
        )}
      >
        {wish ? t`★ 心愿` : t`设心愿`}
      </button>
      {open && (
        <div class="workshop wish">
          <strong>{t`本命心愿 · 橙装权重 ×3`}</strong>
          <small>{t`选择一件，首领奖励必入选。再点取消。`}</small>
          {options(SIGNATURE[G.hero.kind], wish, select)}
          <button type="button" onClick={closeHeroDrawer}>
            {t`收起`}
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
  // Both panels use the top right. Preserve the offer and folded state while reading intel.
  if (!row || G.over || msgLogOpen.value) return null;
  const take = (key: LegendKey) => report(command({ t: 'wish', key, offer: row.id }));
  return (
    <div class="hud workshop boss-choice">
      <button type="button" onClick={() => toggle(fold === row.id ? 0 : row.id)}>
        <strong>{t`传奇三选一 · ${row.lv} 级`}</strong>
        {fold === row.id ? t`展开` : t`稍后`}
      </button>
      {fold !== row.id && (
        <>
          <small>
            {t`战斗继续 ·`} {G.hero.slot < 0 ? t`落在击杀处` : t`选中落在英雄脚下`}{' '}
            {t`· 待选 ${G.loot.offers.length} 件`}
          </small>
          {options(row.keys, row.wish, take)}
        </>
      )}
    </div>
  );
}
