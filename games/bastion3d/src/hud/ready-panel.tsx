// A compact non-modal inventory row. Costs are visible before each order, never inferred from a stale selection.

import type { JSX } from 'preact';
import { useState } from 'preact/hooks';
import { GEAR_SLOTS, SLOT_NAME } from '../data/affixes.ts';
import { UPGRADE } from '../data/forge.ts';
import { upTier } from '../gear/gear.ts';
import { track } from '../gear/upgrade.ts';
import { t } from '../i18n/t.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { report } from './actions.ts';
import { toggleHeroDrawer } from './forge-panel.tsx';
import { advice, betterCount, spares } from './ready-actions.ts';
import { wearBetter } from './slot-quick.ts';
import { heroDrawer, tick } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

function ReadyBtn(p: {
  title: string;
  sub: string;
  tip: string;
  off?: boolean;
  attr?: Record<string, string>;
  onClick: () => void;
}): JSX.Element {
  return (
    <button
      type="button"
      {...p.attr}
      aria-disabled={p.off ? 'true' : undefined}
      onClick={() => {
        if (!p.off) p.onClick();
      }}
      {...tipHandlers(tipOf(p.title, undefined, () => [p.tip]))}
    >
      {p.title}
      <small>{p.sub}</small>
    </button>
  );
}

/** One-click equip-better button in the inventory header (kept in one place, not duplicated inside 整备). */
export function WearBetterButton(): JSX.Element {
  tick.value;
  const n = betterCount();
  return (
    <button
      type="button"
      class={n ? 'sort has-better' : 'sort'}
      aria-disabled={n ? undefined : 'true'}
      onClick={() => {
        if (n) wearBetter();
      }}
      {...tipHandlers(
        tipOf(t`换上更好的`, undefined, () => [
          n ? t`换上背包中 ${n} 件战力更高的装备，旧装放入背包` : t`背包里没有比身上战力更高的装备`,
        ]),
      )}
    >
      {t`换上更好的`}
    </button>
  );
}

function ReadyRow(): JSX.Element {
  tick.value;
  const up = advice();
  const slots = spares();
  const melt = () => {
    const current = spares();
    if (current.join() !== slots.join()) return;
    for (const slot of current) {
      const err = command({ t: 'salvage', slot });
      if (err) return report(err);
    }
    report('');
  };
  const upgrade = () => {
    if (advice() === up) report(command({ t: 'gearUp', slot: up }));
  };
  const upSub =
    up < 0 ? t`暂无可强化部位` : t`${SLOT_NAME[GEAR_SLOTS[up]]} +1 · ${UPGRADE.cost[track()[up]].scrap} 精铁`;
  return (
    <aside class="workshop ready-row">
      <strong>{t`整备`}</strong>
      <ReadyBtn
        title={t`分解多余`}
        sub={t`${slots.length} 件无提升蓝装及以下`}
        attr={{ 'data-spares': '' }}
        off={!slots.length}
        tip={
          slots.length
            ? t`仅分解 ${slots.length} 件无战力提升的蓝装及以下装备（保护锁定、铭刻中与带宝石/血铸装备）`
            : t`背包里没有无提升的多余蓝装及以下装备`
        }
        onClick={melt}
      />
      <ReadyBtn
        title={t`强化建议`}
        sub={upSub}
        attr={{ 'data-advice': '' }}
        off={up < 0}
        tip={
          up < 0
            ? t`精铁不足或所有穿戴部位均已满级`
            : t`将${SLOT_NAME[GEAR_SLOTS[up]]}强化 +1，消耗 ${UPGRADE.cost[track()[up]].scrap} 精铁`
        }
        onClick={upgrade}
      />
      <ReadyBtn
        title={t`按提升排序`}
        sub={t`高 → 低`}
        attr={{ 'data-gain': '' }}
        tip={t`按相对当前穿戴的战力提升从高到低整理背包`}
        onClick={() => report(command({ t: 'sortBag', gain: true }))}
      />
    </aside>
  );
}
export function ReadyButton(): JSX.Element {
  tick.value;
  const open = heroDrawer.value === 'ready';
  const [read, seen] = useState(0);
  const dawn = G.wave > 0 && !G.night && read !== G.wave;
  return (
    <>
      <button
        type="button"
        data-ready=""
        class={dawn ? 'prepare lit' : 'prepare'}
        aria-expanded={open}
        onClick={() => {
          toggleHeroDrawer('ready');
          seen(G.wave);
        }}
        {...tipHandlers(tipOf(t`整备`, undefined, () => [t`分解多余低品质装、一键强化建议与按提升排序（Esc 关闭）`]))}
      >
        {t`整备`}
      </button>
      {open && <ReadyRow />}
    </>
  );
}

/** A gear's forge upgrade, bottom left of its slot, coloured and glowing by upTier; it pops when the level rises. */
export function UpLabel({ up, active }: { up: number; active: number }): JSX.Element {
  return (
    <span key={up} class="upl num" data-t={upTier(up)}>
      +{active}
      {active < up && <small>/{up}</small>}
    </span>
  );
}
