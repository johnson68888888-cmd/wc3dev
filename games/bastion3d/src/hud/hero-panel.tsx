// Hero selection panel (WC3): level and xp bar, skill levels, stats, and the six-slot inventory. Click uses an item,
// Shift+click sells it at a shop nearby (purifies cursed gear), Ctrl+click puts gear down, right click picks it up
// and the next click on a slot puts it there. Dragging a slot moves, drops or sells it (inv-drag.ts).
import type { JSX } from 'preact';
import { critChance } from '../combat-stats.ts';
import { healable } from '../curses.ts';
import { HERO } from '../data/hero.ts';
import { IDEF, isConsumable } from '../data/items.ts';
import { SKILL } from '../data/skills.ts';
import { G, heroKindDef } from '../game-state.ts';
import { gearName } from '../gear.ts';
import { type Carried, itemSell, pickedTalents } from '../hero.ts';
import { activeGhouls } from '../lich-skills.ts';
import { shopAt } from '../picking.ts';
import type { Soldier } from '../units.ts';
import { dropItem, forgeItem, moveItemTo, purifyItem, sellItem, sortHeroBag, useItem } from './actions.ts';
import { AttrBlock } from './attr-block.tsx';
import { CooldownSweep } from './cooldown.tsx';
import { compareTarget, gearTip, shopTip } from './gear-text.ts';
import { itemKey } from './hotkeys.ts';
import { carriedIcon } from './icons/carried.ts';
import { Icon } from './icons/icon.tsx';
import { cancelDrag, consumeDragClick, slotDown, slotMove, slotUp } from './inv-drag.ts';
import { Act, HpLine, ManaLine, Portrait } from './parts.tsx';
import { skillTip } from './skill-text.ts';
import { HeroResourcePills, SoldierStats, StatPill } from './stat-chips.tsx';
import { forgeMode, heldItem, type ItemTip } from './state.ts';
import { StatusRow, soldierStatus } from './status-row.tsx';
import { hideTip, showTip, tipHandlers, tipOf } from './tooltip.tsx';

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
  forgeMode.value = '';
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
  const active = G.hero.items.slice(0, HERO.slots);
  return gearTip(it, compareTarget(it, active, passive ? -1 : i), slotHint(it, passive));
}
function slotHover(i: number, e: PointerEvent): void {
  const item = slotTip(i);
  if (item) showTip({ item }, e);
}

function slotPick(e: MouseEvent, i: number): void {
  e.preventDefault();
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

function Inventory(): JSX.Element {
  return (
    <div id="inv" class="inv">
      {renderSlots(0, HERO.slots)}
      <button type="button" class="bev sort" onClick={sortHeroBag}>
        整理
      </button>
      <div
        class="bag-head"
        {...tipHandlers(
          tipOf('扩展背包（6格）', undefined, () => [
            '仅用于存放物品，不提供携带属性与套装效果',
            '拖入上方 6 格装备生效；拖到地面丢弃；拖到商店出售',
          ]),
        )}
      >
        <span>背包</span>
        <small>无属性</small>
      </div>
      {renderSlots(HERO.slots, G.hero.items.length)}
    </div>
  );
}

/** Learnt skills: icon, level pips, cooldown shade; the tip names the talents picked. */
function SkillRow(): JSX.Element {
  const talents = pickedTalents().map((t) => t.name);
  return (
    <div
      class="skills"
      {...tipHandlers(tipOf('天赋', undefined, () => [talents.length ? talents.join('、') : '尚未选择天赋']))}
    >
      {heroKindDef().skills.map((k) => {
        const lv = G.hero.skills[k];
        const d = SKILL[k];
        const cd = G.hero.cd[k];
        const total = 'cd' in d ? d.cd[lv - 1] : 0;
        return (
          <span
            key={k}
            class={lv ? 'sk' : 'sk off'}
            data-skill={k}
            {...tipHandlers(tipOf(`${d.name} ${lv} 级`, undefined, () => [skillTip(k)]))}
          >
            <Icon name={k} frame={G.hero.kind === 'lichking' ? undefined : 'skill'} />
            <CooldownSweep left={cd} total={total} />
            {lv > 0 && <b>{lv}</b>}
          </span>
        );
      })}
    </div>
  );
}

function LichSummonPills(): JSX.Element | null {
  if (G.hero.kind !== 'lichking') return null;
  const ghouls = activeGhouls();
  const wyrm = G.hero.wyrm.left;
  if (!ghouls && wyrm <= 0) return null;
  return (
    <>
      {ghouls > 0 && (
        <StatPill
          icon="ghoul"
          text={`食尸鬼 ${ghouls}/${SKILL.raiseghoul.max}`}
          tone="frost"
          tip="当前在场食尸鬼数量"
          lines={() => [`最多同时存在 ${SKILL.raiseghoul.max} 只食尸鬼，受死亡光环增益`]}
        />
      )}
      {wyrm > 0 && (
        <StatPill
          icon="frostwyrm"
          text={`冰霜巨龙 ${Math.ceil(wyrm)}s`}
          tone="frost"
          tip="冰霜巨龙正在战场翱翔"
          lines={() => [`剩余 ${wyrm.toFixed(1)} 秒，每 ${SKILL.frostwyrm.rate} 秒喷吐寒冰吐息`]}
        />
      )}
    </>
  );
}

export function HeroPanel({ s }: { s: Soldier }): JSX.Element {
  const [xp, need] = xpProgress();
  return (
    <>
      <Portrait icon={s.def.key} frame={s.def.key === 'lichking' ? undefined : 'unit'}>
        <div class="head">
          <h3>
            {s.def.name}
            <small class="lv">{G.hero.level} 级</small>
          </h3>
          <div class="icon-row">
            <SkillRow />
            <StatusRow list={soldierStatus(s)} />
          </div>
        </div>
        <div class="bars">
          <HpLine hp={s.hp} mhp={s.def.hp} regen={healable(s) ? s.def.regen : 0} />
          <ManaLine mp={G.hero.mp} max={s.def.mana} regen={s.def.manaRegen} />
        </div>
        <div class="xp" {...tipHandlers(tipOf(`经验 ${G.hero.xp}`))}>
          <i style={{ width: `${((xp / need) * 100).toFixed(0)}%` }} />
        </div>
        <AttrBlock />
        <SoldierStats
          d={s.def}
          kills={s.kills}
          order={s.order.kind}
          crit={critChance(s.def)}
          extra={
            <>
              <LichSummonPills />
              <HeroResourcePills />
            </>
          }
        />
      </Portrait>
      <Inventory />
    </>
  );
}
