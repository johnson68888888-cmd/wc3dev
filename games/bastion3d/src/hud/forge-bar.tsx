// The forge toolbar over the hero inventory (分解 / 强化 / 重铸 / 镶嵌 near a shop, 吞噬 near an altar) and the
// backpack's one-click salvage. Plain render helpers called from Inventory: no hooks and no signal reads (a signal
// read would make Inventory signal-driven, and @preact/signals would then skip its re-renders with the panel).
import type { JSX } from 'preact';
import { REROLL, SALVAGE, SALVAGE_BAG, UPGRADE } from '../data/forge.ts';
import { SOULBOX } from '../data/growth.ts';
import { QUALITY } from '../data/quality.ts';
import { devourGate } from '../gear/devour.ts';
import { bagSalvageCheck, bagSalvageSlots } from '../gear/forge.ts';
import { tradeCheck } from '../heroes/hero-shop.ts';
import { reasonText } from '../sim/reason.ts';
import { salvageBag } from './actions.ts';
import { pctOf } from './format.ts';
import { devourRule, matCostText, matsText, stonesText } from './gear-text.ts';
import { pickForge } from './hero-actions.ts';
import { type ForgeAct, forgeMode } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

type Forge = Exclude<ForgeAct, ''>;

/** Button labels in toolbar order. */
export const FORGE_NAME = {
  salvage: '分解',
  gearUp: '强化',
  reroll: '重铸',
  socket: '镶嵌',
  devour: '吞噬',
} as const satisfies Record<Forge, string>;
const FORGES = Object.keys(FORGE_NAME) as Forge[];

const forgeTip = (k: Forge): string => {
  switch (k) {
    case 'salvage':
      return `把装备分解成材料：${SALVAGE.map((c, q) => `${QUALITY[q].grade} ${matCostText(c)}`).join('，')}`;
    case 'gearUp':
      return `主词条每级 +${pctOf(UPGRADE.step)}，最高 +${UPGRADE.max}（100% 成功）`;
    case 'reroll':
      return `花 ${matCostText(REROLL.cost)} 随机重掷一条非主词条`;
    case 'socket':
      return `轮换有孔装备镶嵌的魂石（同类魂石不叠加）。魂石：${stonesText()}`;
    case 'devour':
      return devourRule();
  }
};

/** Why forge action k can't be picked now (the shop four need a shop nearby, devour a hungry soul box at an altar). */
const forgeBlock = (k: Forge): string => (k === 'devour' ? devourGate() : tradeCheck());

/** The toolbar: pick an action, then click gear slots until right click or Esc; greyed with the reason when out of
 *  reach. The picked one wears the chosen look (style/chooser.css). */
export function renderForgeBar(): JSX.Element {
  const on = forgeMode.peek(); // every forgeMode writer calls refresh() (hero-actions.ts)
  return (
    <fieldset class="forge-bar" aria-label="锻造">
      {FORGES.map((k) => {
        const block = forgeBlock(k);
        const lines = (): string[] => [
          forgeTip(k),
          '选好后逐件点击装备，右键或 Esc 退出',
          block ? reasonText(block) : `材料：${matsText()}`,
        ];
        return (
          <button
            key={k}
            type="button"
            class="bev"
            data-forge={k}
            aria-pressed={on === k}
            disabled={!!block && on !== k}
            onClick={() => pickForge(k)}
            {...tipHandlers(tipOf(FORGE_NAME[k], undefined, lines))}
          >
            {FORGE_NAME[k]}
          </button>
        );
      })}
    </fieldset>
  );
}

/** 一键分解 on the backpack header: breaks its gear up to blue (SALVAGE_BAG), shown with how many it takes. */
export function renderBagSalvage(): JSX.Element {
  const block = bagSalvageCheck();
  const n = bagSalvageSlots().length;
  const lines = (): string[] => [
    `分解背包里${QUALITY[SALVAGE_BAG.maxQ].name}及以下的装备，共 ${n} 件`,
    `不含诅咒、强化过、成长装备、任务物品和${SOULBOX.name}`,
    block ? reasonText(block) : `材料：${matsText()}`,
  ];
  return (
    <button
      type="button"
      class="sort"
      data-salvage-bag=""
      disabled={!!block}
      onClick={salvageBag}
      {...tipHandlers(tipOf('一键分解', undefined, lines))}
    >
      一键分解
    </button>
  );
}
