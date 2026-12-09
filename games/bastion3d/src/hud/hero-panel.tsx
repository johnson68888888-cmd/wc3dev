// Hero selection panel (WC3): level and xp bar, skill levels, stats, and the six-slot inventory. Click uses an item,
// Shift+click sells it at a shop nearby (purifies cursed gear), Ctrl+click puts gear down, right click picks it up
// and the next click on a slot puts it there. Dragging a slot moves, drops or sells it (inv-drag.ts).
import type { JSX } from 'preact';
import { critChance } from '../combat-stats.ts';
import { HERO } from '../data/hero.ts';
import { IDEF } from '../data/items.ts';
import { SKILL } from '../data/skills.ts';
import { G, heroKindDef } from '../game-state.ts';
import { gearName } from '../gear.ts';
import { type Carried, itemSell, pickedTalents } from '../hero.ts';
import type { Soldier } from '../units.ts';
import { dropItem, forgeItem, moveItemTo, purifyItem, sellItem, sortHeroBag, useItem } from './actions.ts';
import { CooldownSweep } from './cooldown.tsx';
import { soldierRows } from './describe.ts';
import { compareTarget, gearTip, matsText, shopTip, stonesText } from './gear-text.ts';
import { itemKey } from './hotkeys.ts';
import { carriedIcon } from './icons/carried.ts';
import { Icon } from './icons/icon.tsx';
import { cancelDrag, consumeDragClick, slotDown, slotMove, slotUp } from './inv-drag.ts';
import { Act, HpLine, Portrait, StatRows } from './parts.tsx';
import { skillTip } from './skill-text.ts';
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
  },
  move: moveItemTo,
  drop: dropItem,
  sell: sellItem,
};

/** Slot key cap: the slots sit in numpad order, so a numpad key shows as its digit alone. */
const slotKeyCap = (i: number): string => itemKey(i).replace(/^Num(?=\d$)/, '');

/** Control hint tailored to what `it` can actually do (potions use, cursed gear purifies, gear drops). */
function slotHint(it: Carried): string {
  if (typeof it === 'string') {
    return IDEF[it].heal ? '点击使用 · Shift+点击 出售 · 右键 拿起' : 'Shift+点击 出售 · 右键 拿起';
  }
  return it.curse ? 'Shift+点击 净化 · 右键 拿起' : 'Shift+点击 出售 · Ctrl+点击 丢下 · 右键 拿起';
}

/** Slot i's item tip, compared with other carried gear of its kind; null when empty. */
function slotTip(i: number): ItemTip | null {
  const it = G.hero.items[i];
  if (!it) return null;
  if (typeof it === 'string') return shopTip(IDEF[it], `出售 ${itemSell(it)} 金`, slotHint(it));
  return gearTip(it, compareTarget(it, G.hero.items, i), slotHint(it));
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
  const cls = heldItem.value === i ? 'slot held' : forgeMode.value && k ? 'slot forge' : 'slot';
  const gear = typeof k === 'object' ? k : null;
  return (
    <Act
      act="slot"
      class={cls}
      data-slot={i}
      data-item={k ? carriedIcon(k).name : ''}
      data-q={gear?.q}
      data-cursed={gear?.curse ? '' : undefined}
      aria-label={k ? carriedName(k) : '空'}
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
      <kbd class="hk">{slotKeyCap(i)}</kbd>
      <CooldownSweep left={left} total={total} />
    </Act>
  );
}

function Inventory(): JSX.Element {
  return (
    <div id="inv" class="inv">
      {G.hero.items.map((k, i) => {
        const [left, total] = itemCd(k);
        // the slot index is the identity
        return <Slot key={i} k={k} i={i} n={G.hero.counts[i]} left={left} total={total} />;
      })}
      <button type="button" class="bev sort" onClick={sortHeroBag}>
        整理
      </button>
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
            <Icon name={k} frame="skill" />
            <CooldownSweep left={cd} total={total} />
            {lv > 0 && <b>{lv}</b>}
          </span>
        );
      })}
    </div>
  );
}

export function HeroPanel({ s }: { s: Soldier }): JSX.Element {
  const [xp, need] = xpProgress();
  return (
    <>
      <Portrait icon={s.def.key} frame="unit">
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
        <HpLine hp={s.hp} mhp={s.def.hp} />
        <div class="xp" {...tipHandlers(tipOf(`经验 ${G.hero.xp}`))}>
          <i style={{ width: `${((xp / need) * 100).toFixed(0)}%` }} />
        </div>
        <StatRows
          rows={[
            ...soldierRows(s.def, s.kills, s.order.kind, critChance(s.def)),
            ['材料', matsText()],
            ['魂石', stonesText()],
          ]}
        />
      </Portrait>
      <Inventory />
    </>
  );
}
