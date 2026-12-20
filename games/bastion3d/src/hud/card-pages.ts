// Command card pages (WC3: 4 × 4 slots, more rows when needed): what the card offers for soldiers, a building,
// nothing, or the build menu.

import type { Building } from '../buildings/buildings.ts';
import { place, quickFoundBase, startPlace } from '../buildings/place.ts';
import { repairQuote } from '../buildings/repair.ts';
import { researchAt } from '../buildings/research-state.ts';
import { heroRevives, heroTaken, pactLimit, trainCost, trainingList } from '../buildings/train.ts';
import { upgradeInfo } from '../buildings/upgrade.ts';
import { BDEF, type Cost } from '../data/buildings.ts';
import { isGiant } from '../data/caldera.ts';
import { SHOP_ORDER } from '../data/items.ts';
import { UDEF } from '../data/units.ts';
import { shopDef } from '../gear/pools.ts';
import { buyCheck } from '../heroes/hero-shop.ts';
import { mainBuilding, sameKindBuildings, sel } from '../input/selection.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G, heroKindDef, wallet } from '../sim/game-state.ts';
import { reasonText } from '../sim/reason.ts';
import { canPay } from '../sim/wallet.ts';
import type { Soldier } from '../units/units.ts';
import {
  buyItem,
  closeBuildMenu,
  demolishSelected,
  giveOrder,
  repairList,
  repairSelected,
  trainSelected,
  upgradeSelected,
} from './actions.ts';

import { favoriteHint, toggleFavorite } from './build-favorites.ts';
import { type CardCmd, type CardPage, cardSlots, packCard } from './card-cmd.ts';
import { buildingInfo, needLine, ORDER_TIP, trainTip } from './describe.ts';
import { unloadCmd } from './garrison-actions.ts';
import { shopTip } from './gear-text.ts';
import { selHero } from './hero-actions.ts';
import { craftCmd, devourCmd, heroCmds } from './hero-card.ts';
import { buildKey, hotkey, ORDER_KEYS, trainKey } from './hotkeys.ts';
import { aim, buildMenu, visibleBuildings } from './state.ts';

const noop = (): void => {};
const short = (c: Cost): boolean => wallet(HUMAN).gold < c.gold || wallet(HUMAN).wood < c.wood;

const BACK: CardCmd = { act: 'back', icon: 'back', name: '返回', key: hotkey('cancel'), tip: '', run: closeBuildMenu };

/** Fixed grid, with an optional return action in the last slot. */
function page(cmds: readonly (CardCmd | null | false)[], last: CardCmd | null): CardPage {
  const n = cardSlots(cmds.length);
  const out: (CardCmd | null)[] = Array.from({ length: n }, (_, i) => cmds[i] || null);
  out[n - 1] = last;
  return out;
}

function buildPage(withBack: boolean): CardPage {
  const plan = buildMenu.value === 'blueprint';
  const cmds = visibleBuildings().map((k, i): CardCmd => {
    const d = BDEF[k];
    const tip = buildingInfo(d);
    const run = (): void => startPlace(k);
    const need = plan ? '' : needLine(d);
    return {
      act: 'place',
      icon: k,
      name: d.name,
      key: buildKey(i),
      alt: () => toggleFavorite(k),
      detail: { foot: favoriteHint(k) },
      tip: plan ? `蓝图免费，右键地图上的蓝图可移除。${tip}` : tip,
      run,
      cost: plan ? undefined : d,
      poor: !plan && !canPay(HUMAN, d),
      need,
      disabled: !!need,
    };
  });
  for (const c of cmds) c.on = place.key === c.icon;
  return page(cmds, plan ? { ...BACK, name: '退出蓝图' } : withBack ? BACK : null);
}

/** The hero uses all four rows. Other soldiers retain just their orders. */
function orderPage(): CardPage {
  const cmds = ORDER_KEYS.map(([kind, name]): CardCmd => {
    const run = (): void => giveOrder(kind);
    const data = { 'data-order': kind };
    return {
      act: 'order',
      icon: kind,
      name,
      key: hotkey(kind),
      tip: ORDER_TIP[kind],
      run,
      on: aim.value === kind,
      data,
    };
  });
  if (!selHero()) {
    const medics = Array.from(sel.units).filter((s) => s.alive && s.def.key === 'priest');
    if (medics.length) {
      const on = medics.every((s) => s.autoHeal);
      cmds.push({
        act: 'priestHeal',
        key: '',
        icon: 'priest',
        name: on ? '自动治疗 · 开' : '自动治疗 · 关',
        tip: '点击切换。每 2 秒治疗 8 米内生命比例最低者 25 点，英雄减半。圣化遗体始终生效。',
        on,
        run: () => {
          command({ t: 'priestHeal', ids: medics.map((s) => s.id), on: !on });
        },
      });
    }
    return page(cmds, null);
  }
  return [...cmds, ...heroCmds()];
}

function trainNeed(b: Building, n: number, k: keyof typeof UDEF): string {
  if (n === 1 && researchAt(b.id)) return reasonText('techBusy');
  const d = UDEF[k];
  return pactLimit(k) || needLine(d) || (d.hero && heroTaken(d) ? reasonText('heroOne') : '');
}
function trainCmds(b: Building, n: number): CardCmd[] {
  if (!b.def.trains || !b.done) return [];
  // Once a hero has been summoned for the match, the altar only offers that hero (never unchosen kinds as "复活XXX").
  const list = trainingList(b).filter((k) => !UDEF[k].hero || !G.hero.summoned || k === heroKindDef().unit);
  return list
    .map((k, i): CardCmd => {
      const d = UDEF[k];
      const run = (): void => trainSelected(k);
      const data = { 'data-train': k };
      const many = n > 1 && !isGiant(k) ? `选中的 ${n} 座${b.def.name}各训练一名。` : '';
      const cost = trainCost(d);
      const rev = heroRevives(d);
      const name = rev ? `复活${d.name}` : d.name;
      // the head of the queue shows its training progress
      const queued = b.queue.reduce((count, unit) => count + Number(unit === k), 0);
      const sweep = b.queue[0] === k ? { left: d.bt - b.qt, total: d.bt } : undefined;
      const need = trainNeed(b, n, k);
      return {
        act: 'train',
        icon: k,
        name,
        key: i >= 6 || isGiant(k) ? '' : trainKey(i),
        tip: trainTip(d) + many,
        run,
        cost,
        data,
        sweep,
        queued,
        need,
      };
    })
    .map((c) => {
      const poor = !!c.cost && short(c.cost);
      return { ...c, poor, disabled: !!c.need || poor };
    });
}

/** The shop's card: one button per item; it says why the hero can't buy it now. */
function shopCmds(): CardCmd[] {
  return SHOP_ORDER.map((k): CardCmd => {
    const it = shopDef(k);
    const block = reasonText(buyCheck(k));
    const item = shopTip(it, `售价 ${it.gold} 金`, block || '卖给英雄');
    const cost = { gold: it.gold, wood: 0 };
    const run = (): void => buyItem(k);
    const data = { 'data-item': k } as const;
    return { act: 'buy', icon: k, name: it.name, key: '', tip: '', item, run, cost, poor: short(cost), data };
  });
}

/** The repair button for the damaged buildings in `repair`; while b is being repaired, its progress instead. */
function repairCmd(b: Building, repair: Building[]): CardCmd | false {
  const q = repairQuote(repair);
  if (repair.length > 0) {
    return {
      act: 'repair',
      icon: 'repair',
      name: '修理',
      key: hotkey('repair'),
      tip: q.n > 1 ? `修理 ${q.n} 处（墙连同相连的段）` : '修复到满血',
      run: repairSelected,
      cost: q,
      poor: short(q),
    };
  }
  // the share of max hp still to restore
  const sweep = { left: b.rep, total: b.mhp };
  return (
    b.rep > 0 && {
      act: 'repair',
      icon: 'repair',
      name: '修理中',
      key: '',
      tip: '正在修理',
      run: noop,
      disabled: true,
      sweep,
    }
  );
}

function buildingTop(b: Building, train: CardCmd[]): (CardCmd | null)[] {
  if (!b.done) return [];
  if (b.def.shop) return shopCmds();
  if (b.def.key === 'altar') return [...train, craftCmd(), devourCmd()];

  return [...train];
}

function buildingPage(b: Building): CardPage {
  const n = sameKindBuildings().length;
  const many = n > 1 ? `（选中的 ${n} 座同时执行）` : '';
  const repair = repairList();
  const up = b.def.wall || b.def.key === 'frost' ? upgradeInfo(b) : null;
  const train = trainCmds(b, n);
  const fix = repairCmd(b, repair);
  const upgrade: CardCmd | null = up && {
    act: 'upgrade',
    icon: 'upgrade',
    name: b.def.key === 'swall' ? '改城门' : b.def.key === 'frost' ? '凛冬' : '升级',
    key: hotkey('upgrade'),
    tip: `${up.label}：${up.tip}${up.run ? '（价格按段计）' : ''}${many}`,
    run: upgradeSelected,
    cost: up,
    poor: short(up),
    need: reasonText(up.need),
    disabled: !!up.need || short(up),
  };
  const demolish: CardCmd | false = b.def.key !== 'cc' && {
    act: b.done ? 'demolish' : 'cancelbuild',
    icon: 'demolish',
    name: b.done ? '拆除' : '取消',
    key: hotkey('demolish'),
    tip: `${b.done ? '拆除建筑，返还一半造价' : '取消施工，返还全部造价'}${sel.bs.size > 1 ? `（选中的 ${sel.bs.size} 座）` : ''}`,
    run: demolishSelected,
  };
  return page(packCard(buildingTop(b, train), [fix, upgrade, unloadCmd(b), demolish]), null);
}

function anyAlive(units: ReadonlySet<Soldier>): boolean {
  for (const s of units) if (s.alive) return true;
  return false;
}

function foundBasePage(): CardPage {
  return page(
    [
      {
        act: 'place',
        icon: 'cc',
        name: '建指挥中心',
        key: '',
        tip: '左键在地图任意平地或高地建立指挥中心（自动清理周边树木）',
        run: () => startPlace('cc'),
        on: place.key === 'cc',
      },
      {
        act: 'foundQuick',
        icon: 'crest',
        name: '推荐落址',
        key: '',
        tip: '自动选择一处优质高地/空地立即建立基地并开始战局',
        run: quickFoundBase,
      },
    ],
    null,
  );
}

export function showingBuildGrid(): boolean {
  return G.founded && (!!buildMenu.value || !!place.key || (!mainBuilding() && !anyAlive(sel.units) && !sel.z));
}

/** The card for the current selection; idle defaults directly to the building grid (global actions sit in IdleDock). */
export function cardPage(building: boolean = showingBuildGrid()): CardPage {
  if (!G.founded) return foundBasePage();
  if (building) return buildPage(!!buildMenu.value || !!place.key);
  const b = mainBuilding();
  if (b) return b.f === HUMAN ? buildingPage(b) : page([], null);
  if (anyAlive(sel.units)) return orderPage();
  return page([], null);
}
