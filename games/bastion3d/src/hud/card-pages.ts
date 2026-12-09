// Command card pages (WC3: 4 × 4 slots, more rows when needed): what the card offers for soldiers, a building,
// nothing, or the build menu.

import { type Building, canAfford } from '../buildings.ts';
import { BDEF, BUILD_ORDER, type Cost } from '../data/buildings.ts';
import { FIRST_WAVE, WAVE_GAP, WAVES } from '../data/game.ts';
import { IDEF, SHOP_ORDER } from '../data/items.ts';
import { UDEF } from '../data/units.ts';
import { G } from '../game-state.ts';
import { buyCheck } from '../hero.ts';
import { place, startPlace } from '../place.ts';
import { reasonText } from '../reason.ts';
import { repairQuote } from '../repair.ts';
import { ccSelected, mainBuilding, sameKindBuildings, sel } from '../selection.ts';
import { heroFallen, trainCost } from '../train.ts';
import type { Soldier } from '../units.ts';
import { upgradeInfo } from '../upgrade.ts';
import {
  buyItem,
  callWave,
  closeBuildMenu,
  demolishSelected,
  giveOrder,
  openBuildMenu,
  repairList,
  repairSelected,
  selectAllSoldiers,
  trainSelected,
  upgradeSelected,
} from './actions.ts';
import { type CardCmd, type CardPage, cardSlots, packCard } from './card-cmd.ts';
import { buildingInfo, needLine, ORDER_TIP, trainTip } from './describe.ts';
import { unloadCmd } from './garrison-actions.ts';
import { shopTip } from './gear-text.ts';
import { selHero, toggleLearnMenu } from './hero-actions.ts';
import { craftCmd, devourCmd, heroCmds, learnCmds } from './hero-card.ts';
import { buildKey, hotkey, ORDER_KEYS, trainKey } from './hotkeys.ts';
import { aim, buildMenu, learnMenu } from './state.ts';

const noop = (): void => {};
const short = (c: Cost): boolean => G.gold < c.gold || G.wood < c.wood;

const BUILD: CardCmd = {
  act: 'build',
  icon: 'build',
  name: '建造',
  key: hotkey('buildMenu'),
  tip: '打开建造菜单',
  run: openBuildMenu,
};
const BACK: CardCmd = { act: 'back', icon: 'back', name: '返回', key: hotkey('cancel'), tip: '', run: closeBuildMenu };

/** `cmds` from the first slot on, `last` in the bottom-right slot (WC3 keeps build / back there); the build
 *  button only shows with the town hall selected. */
function page(cmds: readonly (CardCmd | null | false)[], last: CardCmd): CardPage {
  const n = cardSlots(cmds.length);
  const out: (CardCmd | null)[] = Array.from({ length: n }, (_, i) => cmds[i] || null);
  out[n - 1] = last !== BUILD || ccSelected() ? last : null;
  return out;
}

function buildPage(): CardPage {
  const cmds = BUILD_ORDER.map((k): CardCmd => {
    const d = BDEF[k];
    const tip = buildingInfo(d);
    const run = (): void => startPlace(k);
    const need = needLine(d);
    return {
      act: 'place',
      icon: k,
      name: d.name,
      key: buildKey(k),
      tip,
      run,
      cost: d,
      poor: !canAfford(d),
      need,
      disabled: !!need,
    };
  });
  for (const c of cmds) c.on = place.key === c.icon;
  return page(cmds, BACK);
}

/** Unit orders; with the hero selected also its learn button and cast buttons (row 2 end, row 3). */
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
  if (!selHero()) return page(cmds, BUILD);
  const [learn, ...cast] = heroCmds();
  return page([...cmds, null, null, learn, ...cast], BUILD);
}

const LEARN_BACK: CardCmd = {
  act: 'back',
  icon: 'back',
  name: '返回',
  key: hotkey('cancel'),
  tip: '',
  run: toggleLearnMenu,
};

function trainCmds(b: Building, n: number): CardCmd[] {
  if (!b.def.trains || !b.done) return [];
  return b.def.trains
    .map((k, i): CardCmd => {
      const d = UDEF[k];
      const run = (): void => trainSelected(k);
      const data = { 'data-train': k };
      const many = n > 1 ? `选中的 ${n} 座${b.def.name}各训练一名。` : '';
      const cost = trainCost(d);
      const name = d.hero && heroFallen() ? `复活${d.name}` : d.name;
      // the head of the queue shows its training progress
      const sweep = b.queue[0] === k ? { left: d.bt - b.qt, total: d.bt } : undefined;
      const need = needLine(d);
      return { act: 'train', icon: k, name, key: trainKey(i), tip: trainTip(d) + many, run, cost, data, sweep, need };
    })
    .map((c) => ({ ...c, disabled: !!c.need || (!!c.cost && short(c.cost)) }));
}

/** The shop's card: one button per item; it says why the hero can't buy it now. */
function shopCmds(): CardCmd[] {
  return SHOP_ORDER.map((k): CardCmd => {
    const it = IDEF[k];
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
  const up = upgradeInfo(b);
  const train = trainCmds(b, n);
  const fix = repairCmd(b, repair);
  const upgrade: CardCmd | null = up && {
    act: 'upgrade',
    icon: 'upgrade',
    name: '升级',
    key: hotkey('upgrade'),
    tip: `${up.label}：${up.tip}${up.run ? '（价格按段计）' : ''}${many}`,
    run: upgradeSelected,
    cost: up,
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
  return page(packCard(buildingTop(b, train), [fix, upgrade, unloadCmd(b), demolish]), BUILD);
}

function idlePage(): CardPage {
  const q = repairQuote(repairList());
  const tip = `修理 ${q.n} 处受损建筑，最残的先修`;
  const all: CardCmd = {
    act: 'allsol',
    icon: 'allsol',
    name: '全选士兵',
    key: '',
    tip: '选中全部士兵',
    run: selectAllSoldiers,
  };
  const repair: CardCmd | false = q.n > 0 && {
    act: 'repairall',
    icon: 'repair',
    name: '全部修理',
    key: hotkey('repair'),
    tip,
    run: repairSelected,
    cost: q,
    poor: short(q),
  };
  const wave: CardCmd = {
    act: 'wave',
    icon: 'callWave',
    name: '提前来袭',
    key: hotkey('callWave'),
    tip: '立即召唤下一波尸潮',
    run: callWave,
    disabled: G.wave >= WAVES,
    // time to the next wave, from the full gap (the first wave has its own)
    sweep: G.wave < WAVES ? { left: G.nextWave - G.time, total: G.wave === 0 ? FIRST_WAVE : WAVE_GAP } : undefined,
  };
  return page(
    [all, wave, repair].filter((c): c is CardCmd => !!c),
    BUILD,
  );
}

function anyAlive(units: ReadonlySet<Soldier>): boolean {
  for (const s of units) if (s.alive) return true;
  return false;
}

/** The card for the current selection; the build menu (or a building being placed) takes over the whole card.
 *  The menu closes once the town hall is no longer selected (controls.ts). */
export function cardPage(): CardPage {
  if (buildMenu.value || place.key) return buildPage();
  const b = mainBuilding();
  if (b) return buildingPage(b);
  if (learnMenu.value && selHero()) return page(learnCmds(), LEARN_BACK);
  if (anyAlive(sel.units)) return orderPage();
  if (sel.z) return page([], BUILD);
  return idlePage();
}
