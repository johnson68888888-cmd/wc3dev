// Command card pages (WC3: 4 × 4 slots, more rows when needed): what the card offers for soldiers, a building,
// nothing, or the build menu.

import type { Building } from '../buildings/buildings.ts';
import { place, quickFoundBase, startPlace } from '../buildings/place.ts';
import { repairQuote } from '../buildings/repair.ts';
import { techCheck, techCost } from '../buildings/research.ts';
import { heroRevives, heroTaken, trainCost } from '../buildings/train.ts';
import { upgradeInfo } from '../buildings/upgrade.ts';
import { BDEF, BUILD_ORDER, type Cost } from '../data/buildings.ts';
import { IDEF, SHOP_ORDER } from '../data/items.ts';
import { TECH_BONUS, TECH_DEF, TECH_MAX, type TechKey } from '../data/research.ts';
import { UDEF } from '../data/units.ts';
import { buyCheck } from '../heroes/hero-shop.ts';
import { ccSelected, mainBuilding, sameKindBuildings, sel } from '../input/selection.ts';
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
  openBuildMenu,
  repairList,
  repairSelected,
  researchTech,
  trainSelected,
  upgradeSelected,
} from './actions.ts';
import { type CardCmd, type CardPage, cardSlots, packCard } from './card-cmd.ts';
import { deputyCmds } from './deputy-card.ts';
import { buildingInfo, needLine, ORDER_TIP, trainTip } from './describe.ts';
import { unloadCmd } from './garrison-actions.ts';
import { shopTip } from './gear-text.ts';
import { selHero, toggleLearnMenu } from './hero-actions.ts';
import { craftCmd, devourCmd, heroCmds, learnCmds } from './hero-card.ts';
import { buildKey, hotkey, ORDER_KEYS, trainKey } from './hotkeys.ts';
import type { IconName } from './icons/icon.tsx';
import { aim, buildMenu, learnMenu } from './state.ts';

const noop = (): void => {};
const short = (c: Cost): boolean => wallet(HUMAN).gold < c.gold || wallet(HUMAN).wood < c.wood;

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
function page(cmds: readonly (CardCmd | null | false)[], last: CardCmd | null): CardPage {
  const n = cardSlots(cmds.length);
  const out: (CardCmd | null)[] = Array.from({ length: n }, (_, i) => cmds[i] || null);
  out[n - 1] = last && (last !== BUILD || ccSelected()) ? last : null;
  return out;
}

function buildPage(withBack: boolean): CardPage {
  const plan = buildMenu.value === 'blueprint';
  const cmds = BUILD_ORDER.map((k): CardCmd => {
    const d = BDEF[k];
    const tip = buildingInfo(d);
    const run = (): void => startPlace(k);
    const need = plan ? '' : needLine(d);
    return {
      act: 'place',
      icon: k,
      name: d.name,
      key: buildKey(k),
      tip: plan ? `蓝图免费，右键移除。${tip}` : tip,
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

/** Unit orders; with the hero selected also its learn button (row 2 end), cast buttons and learned passives (row 3,
 *  row 4). */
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
  // Once a hero has been summoned for the match, the altar only offers that hero (never unchosen kinds as "复活XXX").
  const list = b.def.trains.filter((k) => !UDEF[k].hero || !G.hero.summoned || k === heroKindDef().unit);
  return list
    .map((k, i): CardCmd => {
      const d = UDEF[k];
      const run = (): void => trainSelected(k);
      const data = { 'data-train': k };
      const many = n > 1 ? `选中的 ${n} 座${b.def.name}各训练一名。` : '';
      const cost = trainCost(d);
      const rev = heroRevives(d);
      const name = rev ? `复活${d.name}` : d.name;
      // the head of the queue shows its training progress
      const sweep = b.queue[0] === k ? { left: d.bt - b.qt, total: d.bt } : undefined;
      const need = needLine(d) || (d.hero && heroTaken(d) ? reasonText('heroOne') : '');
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

function techTip(key: TechKey): string {
  const lv = G.tech[key];
  const nx = Math.min(TECH_MAX, lv + 1);
  if (key === 'weapon') return `全军士兵与防御塔伤害 +${Math.round(TECH_BONUS.weaponDmg[nx] * 100)}%`;
  if (key === 'armor')
    return `全军士兵护甲 +${TECH_BONUS.armorAdd[nx]}，生命上限 +${Math.round(TECH_BONUS.armorHp[nx] * 100)}%`;
  return `所有建筑生命 +${Math.round(TECH_BONUS.fortHp[nx] * 100)}%，防御塔射程 +${TECH_BONUS.fortRange[nx]} 米`;
}

function techCmd(key: TechKey): CardCmd {
  const d = TECH_DEF[key];
  const lv = G.tech[key];
  const cost = techCost(key);
  const block = reasonText(techCheck(key));
  const done = lv >= TECH_MAX;
  return {
    act: 'research',
    icon: d.icon as IconName,
    name: done ? `${d.name.slice(0, 2)} 满` : `${d.name.slice(0, 2)} ${lv}/${TECH_MAX}`,
    key: '',
    tip: `${d.name}（${lv}/${TECH_MAX} 级）：${techTip(key)}${block ? `。${block}` : ''}`,
    run: () => researchTech(key),
    cost: cost ?? undefined,
    disabled: done || (!!cost && short(cost)),
    data: { 'data-tech': key },
  };
}

function buildingTop(b: Building, train: CardCmd[]): (CardCmd | null)[] {
  if (!b.done) return [];
  if (b.def.shop) return shopCmds();
  if (b.def.key === 'altar') return [...train, craftCmd(), devourCmd()];
  if (b.def.key === 'barracks') return [...train, techCmd('weapon'), techCmd('armor')];
  if (b.def.key === 'cc') return [techCmd('fort'), ...deputyCmds()];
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

/** The card for the current selection; idle defaults directly to the building grid (global actions sit in IdleDock). */
export function cardPage(): CardPage {
  if (!G.founded) return foundBasePage();
  if (buildMenu.value || place.key) return buildPage(true);
  const b = mainBuilding();
  if (b) return b.f === HUMAN ? buildingPage(b) : page([], null);
  if (learnMenu.value && selHero()) return page(learnCmds(), LEARN_BACK);
  if (anyAlive(sel.units)) return orderPage();
  if (sel.z) return page([], BUILD);
  return buildPage(false);
}
