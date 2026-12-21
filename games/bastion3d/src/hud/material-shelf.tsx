// Inventory popover. Counts come from the material stock, not a second view of the hero bag.
import type { JSX } from 'preact';
import { MAT_KEYS, MATS, type MatKey } from '../data/forge.ts';
import { t } from '../i18n/t.ts';
import { G } from '../sim/game-state.ts';
import { toggleHeroDrawer } from './forge-panel.tsx';
import { Icon } from './icons/icon.tsx';
import { heroDrawer, tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

/** What material k is for and where it comes from. */
export function matUse(k: MatKey): string {
  if (k === 'scrap') return t`用于强化和军械库熔炼。分解装备、营地掉落和未掉装备的精英提供。`;
  if (k === 'dust') return t`用于铭刻。来自营地首领或分解精良及以上装备。`;
  if (k === 'essence') return t`用于升品或在祭坛合成神器。来自首领或分解史诗及以上装备。`;
  if (k.endsWith('Fine')) return t`完美宝石已达最高等级。`;
  return k.endsWith('Chip')
    ? t`同色碎宝石满 3 颗自动合成 1 颗完整宝石。`
    : t`同色完整宝石满 3 颗自动合成 1 颗完美宝石。`;
}

export function MaterialShelf(): JSX.Element {
  tick.value;
  const open = heroDrawer.value === 'materials';
  return (
    <>
      <button
        class="sort"
        type="button"
        aria-expanded={open}
        data-materials=""
        onClick={() => toggleHeroDrawer('materials')}
        {...tipHandlers(tipOf(t`锻造材料`, undefined, () => [t`查看精铁、铭刻石、升品石与宝石库存（Esc 关闭）`]))}
      >
        {t`材料`}
      </button>
      {open && (
        <aside class="material-shelf frame" aria-label={t`锻造材料`}>
          <strong>{t`锻造材料`}</strong>
          {MAT_KEYS.map((k) => (
            <span
              key={k}
              data-stock={k}
              {...tipHandlers(tipOf(MATS[k], undefined, () => [matUse(k), t`库存 ${G.mats[k]}`]))}
            >
              <Icon name={`mat:${k}`} />
              <small>{MATS[k]}</small>
              <b>{G.mats[k]}</b>
            </span>
          ))}
        </aside>
      )}
    </>
  );
}
