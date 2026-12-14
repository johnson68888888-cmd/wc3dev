// Hero selection panel (sel-card.tsx): bars, xp and attributes, combat column, and the inventory column. Click uses
// an item, Shift+click sells it at a shop nearby (purifies cursed gear), Ctrl+click puts gear down, right click picks
// it up and the next click on a slot puts it there. Dragging a slot moves, drops or sells it (inv-drag.ts).
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { MAT_KEYS } from '../data/forge.ts';
import { HERO } from '../data/hero.ts';
import { IDEF, isConsumable } from '../data/items.ts';
import { SKILL } from '../data/skills.ts';
import { STONE_KEYS } from '../data/stones.ts';
import { hpRate } from '../gear/curses.ts';
import { gearName } from '../gear/gear.ts';
import { type Carried, heroBaseDef, itemSell } from '../heroes/hero.ts';
import { activeGhouls } from '../heroes/lich-skills.ts';
import { shopAt } from '../input/picking.ts';
import { G } from '../sim/game-state.ts';
import { critChance, critMulOf } from '../units/combat-stats.ts';
import type { Soldier } from '../units/units.ts';
import { dropItem, forgeItem, moveItemTo, purifyItem, sellItem, sortHeroBag, useItem } from './actions.ts';
import { AttrBlock } from './attr-block.tsx';
import { CooldownSweep } from './cooldown.tsx';
import { compareTarget, gearTip, matsText, shopTip, stonesText } from './gear-text.ts';
import { takeForge } from './hero-actions.ts';
import { itemKey } from './hotkeys.ts';
import { carriedIcon } from './icons/carried.ts';
import { Icon } from './icons/icon.tsx';
import { cancelDrag, consumeDragClick, slotDown, slotMove, slotUp } from './inv-drag.ts';
import { Act, HpLine, ManaLine } from './parts.tsx';
import { CombatCol, SelCard, type StatRow } from './sel-card.tsx';
import { soldierCombat } from './sel-stats.ts';
import { type ForgeAct, forgeMode, heldItem, type ItemTip } from './state.ts';
import { StatusRow, soldierStatus } from './status-row.tsx';
import { hideTip, showTip, tipHandlers, tipOf } from './tooltip.tsx';

const FORGE_NAME = {
  salvage: '分解',
  gearUp: '强化',
  reroll: '重铸',
  socket: '镶嵌',
  devour: '吞噬',
} as const satisfies Record<Exclude<ForgeAct, ''>, string>;
const FORGE_HINT = '逐件点击装备执行；右键或 Esc 退出';

const carriedName = (it: Carried): string => (typeof it === 'string' ? IDEF[it].name : gearName(it));

/** XP into the current level over what the level needs (both 1 at the top level). */
function xpProgress(): [number, number] {
  const lv = G.hero.level;
  if (lv >= HERO.maxLevel) return [1, 1];
  const from = lv > 1 ? HERO.xpTo[lv - 2] : 0;
  return [G.hero.xp - from, HERO.xpTo[lv - 1] - from];
}

function slotClick(i: number, e: MouseEvent): void {
  if (consumeDragClick()) return;
  const from = heldItem.value;
  const forge = forgeMode.value;
  heldItem.value = -1;
  if (forge) forgeItem(forge, i);
  else if (from >= 0) {
    if (from !== i) moveItemTo(from, i);
  } else if (e.shiftKey) {
    const it = G.hero.items[i];
    if (typeof it === 'object' && it?.curse) purifyItem(i);
    else sellItem(i);
  } else if (e.ctrlKey) dropItem(i);
  else useItem(i);
}

const DRAG = {
  start: () => {
    heldItem.value = -1;
    hideTip();
  },
  move: moveItemTo,
  drop: dropItem,
  sell: sellItem,
  shopAt,
};

/** Slot key cap: active slots 0..5 sit in numpad order; passive backpack slots 6..11 have no hotkey. */
const slotKeyCap = (i: number): string => (i < HERO.slots ? itemKey(i).replace(/^Num(?=\d$)/, '') : '');

/** Control hint tailored to what `it` can actually do and whether it sits in the passive backpack. */
function slotHint(it: Carried, passive: boolean): string {
  const drag = '长按拖到地面丢弃 · 拖到商店出售';
  if (passive) return `背包存放（无携带属性）· 拖入上方装备栏生效 · ${drag}`;
  if (typeof it === 'string') {
    return isConsumable(IDEF[it]) ? `点击使用 · ${drag}` : drag;
  }
  return it.curse ? 'Shift+点击 净化 · 诅咒物品不可丢弃' : `${drag} · Shift+点击 出售`;
}

/** Slot i's item tip, compared against active equipped gear (0..5); null when empty. */
function slotTip(i: number): ItemTip | null {
  const it = G.hero.items[i];
  if (!it) return null;
  const passive = i >= HERO.slots;
  if (typeof it === 'string') return shopTip(IDEF[it], `出售 ${itemSell(it)} 金`, slotHint(it, passive));
  return gearTip(it, compareTarget(it, G.hero.items, passive ? -1 : i), slotHint(it, passive));
}
function slotHover(i: number, e: PointerEvent): void {
  const item = slotTip(i);
  if (item) showTip({ item }, e);
}

/** Right click: leaves forge mode, else picks the item up (the next slot click puts it there). */
function slotPick(e: MouseEvent, i: number): void {
  e.preventDefault();
  if (takeForge()) return;
  heldItem.value = heldItem.value === i || !G.hero.items[i] ? -1 : i;
}

/** Use cooldown of shop item k still to run, and its full length (left 0: ready). */
function itemCd(k: Carried | null): [number, number] {
  const d = typeof k === 'string' ? IDEF[k] : null;
  return d?.group && d.cd ? [G.hero.itemCd[d.group], d.cd] : [0, 0];
}

// n and left are props, not read inside: Slot reads signals, so @preact/signals skips it when its props are unchanged
function Slot({
  k,
  i,
  n,
  left,
  total,
}: {
  k: Carried | null;
  i: number;
  n: number;
  left: number;
  total: number;
}): JSX.Element {
  const bag = i >= HERO.slots;
  const base = bag ? 'slot bag' : 'slot';
  const cls = heldItem.value === i ? `${base} held` : forgeMode.value && k ? `${base} forge` : base;
  const gear = typeof k === 'object' ? k : null;
  const hk = slotKeyCap(i);
  return (
    <Act
      act="slot"
      class={cls}
      data-slot={i}
      data-item={k ? carriedIcon(k).name : ''}
      data-q={gear?.q}
      data-cursed={gear?.curse ? '' : undefined}
      aria-label={k ? carriedName(k) : bag ? '背包空位' : '空'}
      onClick={(e) => slotClick(i, e)}
      onPointerDown={(e: PointerEvent) => k && slotDown(e, i, DRAG)}
      onPointerMove={slotMove}
      onPointerUp={slotUp}
      onPointerCancel={cancelDrag}
      onPointerEnter={(e: PointerEvent) => slotHover(i, e)}
      onPointerLeave={hideTip}
      onContextMenu={(e) => slotPick(e, i)}
    >
      {k && <Icon {...carriedIcon(k, n)} />}
      {hk && <kbd class="hk">{hk}</kbd>}
      <CooldownSweep left={left} total={total} />
    </Act>
  );
}

function renderSlots(from: number, to: number): JSX.Element[] {
  const out: JSX.Element[] = [];
  for (let i = from; i < to; i++) {
    const k = G.hero.items[i] ?? null;
    const [left, total] = itemCd(k);
    out.push(<Slot key={i} k={k} i={i} n={G.hero.counts[i] ?? 0} left={left} total={total} />);
  }
  return out;
}

/** The inventory's title, or the forge mode while one is on. Forge mode stays on across clicks; it ends when the
 *  inventory leaves the panel (the hero is deselected). Its own component: hooks and the forgeMode read stay out of
 *  Inventory, which must re-render with every panel refresh. */
function InvTitle(): JSX.Element {
  useEffect(
    () => () => {
      forgeMode.value = '';
    },
    [],
  );
  const forge = forgeMode.value;
  return forge ? (
    <span class="forge-on" {...tipHandlers(tipOf(`${FORGE_NAME[forge]}模式`, undefined, () => [FORGE_HINT]))}>
      {FORGE_NAME[forge]}中
    </span>
  ) : (
    <span>装备</span>
  );
}

function Inventory(): JSX.Element {
  return (
    <div id="inv" class="inv">
      <div class="inv-head">
        <InvTitle />
        <button type="button" class="sort" onClick={sortHeroBag}>
          整理
        </button>
      </div>
      <div class="inv-act">{renderSlots(0, HERO.slots)}</div>
      <div
        class="inv-head bag-head"
        {...tipHandlers(tipOf('背包', undefined, () => ['只存放物品，不提供属性和套装效果']))}
      >
        <span>背包</span>
        <small>无属性</small>
      </div>
      <div class="inv-bag">{renderSlots(HERO.slots, G.hero.items.length)}</div>
    </div>
  );
}

/** Soul stones, forge materials and (frost knight) living ghouls: the hero's extra table rows. */
function heroRows(): StatRow[] {
  const stones = STONE_KEYS.reduce((n, k) => n + G.stones[k], 0);
  const mats = MAT_KEYS.reduce((n, k) => n + G.mats[k], 0);
  const rows: StatRow[] = [
    { label: '魂石', value: String(stones), tip: () => [stonesText()] },
    { label: '材料', value: String(mats), tip: () => [matsText()] },
  ];
  const ghouls = G.hero.kind === 'lichking' ? activeGhouls() : 0;
  if (ghouls) rows.push({ label: '食尸鬼', value: `${ghouls}/${SKILL.raiseghoul.max}` });
  return rows;
}

/** XP into the level as a thin bar with its numbers; full at the top level. */
function XpLine(): JSX.Element {
  const [xp, need] = xpProgress();
  return (
    <div class="xpline">
      <span>经验</span>
      <div class="xp">
        <i style={{ width: `${(Math.min(1, Math.max(0, xp / need)) * 100).toFixed(0)}%` }} />
      </div>
      <span class="num">{G.hero.level >= HERO.maxLevel ? '满级' : `${xp} / ${need}`}</span>
    </div>
  );
}

export function HeroPanel({ s }: { s: Soldier }): JSX.Element {
  const crit = critChance(s.def, s);
  const c = soldierCombat(s.def, heroBaseDef(), s.kills, s.order.kind, crit, critMulOf(s, crit));
  c.rows.splice(c.rows.length - 1, 0, ...heroRows());
  return (
    <SelCard
      icon={s.def.key}
      level={G.hero.level}
      name={s.def.name}
      main={
        <>
          <div class="bars">
            <HpLine hp={s.hp} mhp={s.def.hp} regen={hpRate(s)} />
            <ManaLine mp={G.hero.mp} max={s.def.mana} regen={s.def.manaRegen} />
            <XpLine />
          </div>
          <AttrBlock />
        </>
      }
      status={<StatusRow list={soldierStatus(s)} />}
      combat={<CombatCol {...c} />}
      slots={<Inventory />}
    />
  );
}
