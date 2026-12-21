// The forge toolbar over the hero inventory (分解 / 强化 / 铭刻 / 镶嵌 near a shop, 吞噬 near an altar) and the
// backpack's one-click salvage. Plain render helpers called from Inventory: no hooks and no signal reads (a signal
// read would make Inventory signal-driven, and @preact/signals would then skip its re-renders with the panel).

import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { PREFS } from '../app/prefs.ts';
import { REROLL, SALVAGE, SALVAGE_BONUS, UPGRADE } from '../data/forge.ts';
import { SOULBOX } from '../data/growth.ts';
import { QUALITY } from '../data/quality.ts';
import { devourGate } from '../gear/devour.ts';
import { bagSalvageCheck, bagSalvageSlots, forgeHere } from '../gear/forge.ts';
import { t } from '../i18n/t.ts';
import { reasonText } from '../sim/reason.ts';
import { salvageBag, stepSalvageQ } from './actions.ts';
import { closeHeroDrawer, closeWorkshop } from './forge-panel.tsx';
import { pctOf } from './format.ts';
import { devourRule, matCostText, matsText } from './gear-text.ts';
import { pickForge } from './hero-actions.ts';
import { type ForgeAct, forgeMode } from './state.ts';
import { tipHandlers, tipOf } from './tooltip.tsx';

type Forge = Exclude<ForgeAct, '' | 'autoGear'>;

/** Button labels in toolbar order. */
const FORGE_NAME = {
  salvage: t`分解`,
  gearUp: t`强化`,
  reroll: t`铭刻`,
  blood: t`血铸`,
  promote: t`升品`,
  socket: t`镶嵌`,
  devour: t`吞噬`,
} as const satisfies Record<Forge, string>;
const FORGES = Object.keys(FORGE_NAME) as Forge[];

const forgeTip = (k: Forge): string => {
  switch (k) {
    case 'salvage': {
      const bonus = (q: number) => pctOf(SALVAGE_BONUS[q]?.odds ?? 0);
      const yields = SALVAGE.map((c, q) => `${QUALITY[q].grade} ${matCostText(c)}`).join(t`，`);
      return t`蓝装另有 ${bonus(2)} 得铭刻石，紫装另有 ${bonus(3)} 得升品石。分解所得：${yields}`;
    }
    case 'gearUp':
      return t`所有词条每级 +${pctOf(UPGRADE.step)}，最高 +${UPGRADE.max}（100% 成功）`;
    case 'promote':
      return t`蓝升紫花 1 颗升品石，紫升橙花 3 颗，选择传奇或刻印`;
    case 'blood':
      return t`紫橙装限一次，消耗 1 颗升品石。反噬可花 3 颗铭刻石洗去`;
    case 'reroll':
      return t`花 ${matCostText(REROLL.cost)} 选择一条副词条，三选一或保留`;
    case 'socket':
      return t`点装备，选择孔和库存宝石，取下免费`;
    case 'devour':
      return devourRule();
  }
};

/**
 * Why forge action k can't be picked now (the first four work anywhere, devour needs a hungry soul box at an altar).
 */
const forgeBlock = (k: Forge): string => (k === 'devour' ? devourGate() : forgeHere());

/** The toolbar: pick an action, then click gear slots until right click or Esc; greyed with the reason when out of
 *  reach. The picked one wears the chosen look (style/chooser.css). */
export function renderForgeBar(): JSX.Element {
  const on = forgeMode.peek(); // every forgeMode writer calls refresh() (hero-actions.ts)
  return (
    <fieldset class="forge-bar" aria-label={t`锻造`}>
      {FORGES.map((k) => {
        const block = forgeBlock(k);
        const lines = (): string[] => [
          forgeTip(k),
          t`选好后逐件点击装备，右键或 Esc 退出`,
          block ? reasonText(block) : t`材料：${matsText()}`,
        ];
        return (
          <button
            key={k}
            type="button"
            class="bev"
            data-forge={k}
            aria-pressed={on === k}
            aria-disabled={block && on !== k ? 'true' : undefined}
            onClick={() => {
              if (block && on !== k) return;
              pickForge(k);
            }}
            {...tipHandlers(tipOf(FORGE_NAME[k], undefined, lines))}
          >
            {FORGE_NAME[k]}
          </button>
        );
      })}
    </fieldset>
  );
}

/** 一键分解 on the backpack header: breaks its gear up to the quality the button beside it picks (PREFS.salvageQ,
 *  SALVAGE_BAG), shown with how many it takes. */
export function renderBagSalvage(): JSX.Element {
  const q = PREFS.salvageQ;
  const block = bagSalvageCheck(q);
  const n = bagSalvageSlots(q).length;
  const lines = (): string[] => [
    t`按右侧品质档位分解背包所有${QUALITY[q].name}及以下装备，共 ${n} 件`,
    t`保护锁定、铭刻中、成长装备和${SOULBOX.name}；若只分解无提升蓝装请用「整备 → 分解多余」`,
    block ? reasonText(block) : t`材料：${matsText()}`,
  ];
  return (
    <>
      {renderSalvageQ(q)}
      <button
        type="button"
        class="sort"
        data-salvage-bag=""
        aria-disabled={block ? 'true' : undefined}
        onClick={() => {
          if (!block) salvageBag();
        }}
        {...tipHandlers(tipOf(t`一键分解`, undefined, lines))}
      >
        {t`一键分解`}
      </button>
    </>
  );
}

/** The one-click salvage's top quality: click for the next, right-click for the one before. */
function renderSalvageQ(q: number): JSX.Element {
  const lines = (): string[] => [
    t`一键分解只分解${QUALITY[q].name}及以下的装备`,
    t`左键提高一档，右键降低一档（白、绿、蓝、紫）`,
    t`传奇、套装、锁定和成长装备始终不会被分解`,
  ];
  const step = (by: number) => (e: MouseEvent) => {
    e.preventDefault();
    stepSalvageQ(by);
  };
  return (
    <button
      type="button"
      class="sort salvq"
      data-q={q}
      onClick={step(1)}
      onContextMenu={step(-1)}
      {...tipHandlers(tipOf(t`分解品质`, undefined, lines))}
    >
      ≤{QUALITY[q].name.slice(0, 1)}
    </button>
  );
}

const FORGE_HINT = t`逐件点击装备执行；右键或 Esc 退出`;
/** The inventory's title, or the forge mode while one is on. Forge mode stays on across clicks; it ends when the
 *  inventory leaves the panel (the hero is deselected). Its own component: hooks and the forgeMode read stay out of
 *  Inventory, which must re-render with every panel refresh. */
export function InvTitle(): JSX.Element {
  useEffect(
    () => () => {
      closeWorkshop();
      closeHeroDrawer();
      forgeMode.value = '';
    },
    [],
  );
  const forge = forgeMode.value;
  return forge && forge !== 'autoGear' ? (
    <span class="forge-on" {...tipHandlers(tipOf(t`${FORGE_NAME[forge]}模式`, undefined, () => [FORGE_HINT]))}>
      {t`${FORGE_NAME[forge]}中`}
    </span>
  ) : (
    <span>{t`装备`}</span>
  );
}

export function AutoButton(): JSX.Element {
  const on = forgeMode.value === 'autoGear';
  return (
    <button
      type="button"
      class="auto-gear bev"
      aria-label={t`装备自动设置`}
      aria-pressed={on}
      onClick={() => pickForge('autoGear')}
      {...tipHandlers(tipOf(t`自动设置`, undefined, () => [t`拾取、分解、强化`]))}
    >
      <svg
        aria-hidden="true"
        width="15"
        height="15"
        viewBox="0 0 20 20"
        fill="none"
        stroke="currentColor"
        stroke-width="1.6"
      >
        <path d="M1 5h5m4 0h9M1 15h9m4 0h5" />
        <circle cx="8" cy="5" r="2.3" />
        <circle cx="12" cy="15" r="2.3" />
      </svg>
    </button>
  );
}
