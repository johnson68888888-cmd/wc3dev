// Hero selection panel (sel-card.tsx): bars, xp and attributes, combat column, and the inventory column: six worn
// slots (one per gear slot), the backpack and the consumable bar. Click wears backpack gear (takes worn gear off) or
// uses a consumable, Shift+click sells at a shop nearby (purifies cursed gear), Ctrl+click puts it down, right click
// picks it up and the next click on a slot puts it there. Dragging a slot moves, drops or sells it (inv-drag.ts).
import type { JSX } from 'preact';
import { useEffect } from 'preact/hooks';
import { GEAR_SLOTS, SLOT_NAME } from '../data/affixes.ts';
import { MAT_KEYS } from '../data/forge.ts';
import { BAG0, HERO, POT0 } from '../data/hero.ts';
import { IDEF } from '../data/items.ts';
import { SKILL } from '../data/skills.ts';
import { STONE_KEYS } from '../data/stones.ts';
import { gearName, gearVer, upTier } from '../gear/gear.ts';
import { equipTarget } from '../gear/pickup.ts';
import { activeGhouls } from '../heroes/ghouls.ts';
import type { Carried } from '../heroes/hero.ts';
import { shopAt } from '../input/picking.ts';
import { camFocus } from '../render/camera.ts';
import { G } from '../sim/game-state.ts';
import { heroPower } from '../units/power.ts';
import { regenBreakdown } from '../units/stat-breakdown.ts';
import type { Soldier } from '../units/units.ts';
import { dropItem, moveItemTo, purifyItem, sellItem, sortHeroBag, useItem } from './actions.ts';
import { AttrBlock } from './attr-block.tsx';
import { CooldownSweep } from './cooldown.tsx';
import { FORGE_NAME, renderBagSalvage, renderForgeBar } from './forge-bar.tsx';
import { matsText, stonesText } from './gear-text.ts';
import { takeForge } from './hero-actions.ts';
import { itemKey } from './hotkeys.ts';
import { carriedIcon } from './icons/carried.ts';
import { Icon } from './icons/icon.tsx';
import { cancelDrag, consumeDragClick, slotDown, slotMove, slotUp } from './inv-drag.ts';
import { MaterialShelf } from './material-shelf.tsx';
import { Act, HpLine, ManaLine } from './parts.tsx';
import { CombatCol, SelCard, type StatRow } from './sel-card.tsx';
import { soldierCombat } from './sel-stats.ts';
import { forgeClick, holdStart, holdStop, holdSwallow, keepItem, slotHover, wearBetter } from './slot-quick.ts';
import { forgeMode, heldItem } from './state.ts';
import { StatusRow, soldierStatus } from './status-row.tsx';
import { hideTip, tipHandlers, tipOf } from './tooltip.tsx';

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
  if (consumeDragClick() || holdSwallow()) return;
  const from = heldItem.value;
  const forge = forgeMode.value;
  heldItem.value = -1;
  if (forge) forgeClick(forge, i, e.shiftKey);
  else if (from >= 0) {
    if (from !== i) moveItemTo(from, i);
  } else if (e.shiftKey) {
    const it = G.hero.items[i];
    (typeof it === 'object' && it?.curse ? purifyItem : sellItem)(i);
  } else if (e.ctrlKey) dropItem(i);
  else if (i >= POT0) useItem(i);
  else {
    const to = equipTarget(i);
    if (to >= 0) moveItemTo(i, to);
  }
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

/** Mouse down on a slot: middle button locks gear; in upgrade mode a held left button keeps upgrading (no drag in
 *  forge modes); otherwise it may start a drag. */
function slotPress(e: PointerEvent, i: number, k: Carried | null): void {
  if (e.button === 1) {
    e.preventDefault();
    if (typeof k === 'object' && k) keepItem(i);
  } else if (!k) return;
  else if (!forgeMode.value) slotDown(e, i, DRAG);
  else if (forgeMode.value === 'gearUp' && e.button === 0 && !e.shiftKey) holdStart(i);
}
function slotRelease(e: PointerEvent): void {
  holdStop();
  slotUp(e);
}

/** Slot key cap: the consumable bar's slots only. */
const slotKeyCap = (i: number): string => (i >= POT0 ? itemKey(i - POT0).replace(/^Num(?=\d$)/, '') : '');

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

/** What an empty slot i is: its gear slot's name, the backpack or the consumable bar. */
const emptyName = (i: number): string =>
  i < BAG0 ? `${SLOT_NAME[GEAR_SLOTS[i]]}栏` : i < POT0 ? '背包空位' : '消耗品空位';

/** Slot i's classes: its block's size, then held (picked up) or forge-marked. */
function slotCls(i: number, k: Carried | null): string {
  const base = i < BAG0 ? 'slot' : i < POT0 ? 'slot bag' : 'slot pot';
  return heldItem.value === i ? `${base} held` : forgeMode.value && k ? `${base} forge` : base;
}

// n, left and ver are props, not all read inside: Slot reads signals, so @preact/signals skips it when its props are
// unchanged; ver (gearVer) changes with every in-place change to the gear (upgrade, reroll, gem, lock)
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
  ver: string;
}): JSX.Element {
  const cls = slotCls(i, k);
  const gear = typeof k === 'object' ? k : null;
  const bag = i >= BAG0 && i < POT0;
  const hk = slotKeyCap(i);
  return (
    <Act
      act="slot"
      class={cls}
      data-slot={i}
      data-item={k ? carriedIcon(k).name : ''}
      data-q={gear?.q}
      data-cursed={gear?.curse ? '' : undefined}
      aria-label={k ? carriedName(k) : emptyName(i)}
      onClick={(e) => slotClick(i, e)}
      onPointerDown={(e: PointerEvent) => slotPress(e, i, k)}
      onPointerMove={slotMove}
      onPointerUp={slotRelease}
      onPointerCancel={() => {
        holdStop();
        cancelDrag();
      }}
      onPointerEnter={(e: PointerEvent) => slotHover(i, e)}
      onPointerLeave={() => {
        holdStop();
        hideTip();
      }}
      onContextMenu={(e) => slotPick(e, i)}
    >
      {k ? <Icon {...carriedIcon(k, n)} /> : i < BAG0 && <span class="ph">{SLOT_NAME[GEAR_SLOTS[i]]}</span>}
      {gear && !bag && <span class="ilv num">{gear.lv}</span>}
      {gear?.up ? <UpLabel up={gear.up} /> : null}
      {gear?.keep && <i class="lock" />}
      {hk && <kbd class="hk">{hk}</kbd>}
      <CooldownSweep left={left} total={total} />
    </Act>
  );
}

/** A gear's forge upgrade, bottom left of its slot, coloured and glowing by upTier; it pops when the level rises. */
function UpLabel({ up }: { up: number }): JSX.Element {
  return (
    <span key={up} class="upl num" data-t={upTier(up)}>
      +{up}
    </span>
  );
}

function renderSlots(from: number, to: number): JSX.Element[] {
  const out: JSX.Element[] = [];
  for (let i = from; i < to; i++) {
    const k = G.hero.items[i] ?? null;
    const [left, total] = itemCd(k);
    const ver = typeof k === 'object' && k ? gearVer(k) : '';
    out.push(<Slot key={i} k={k} i={i} n={G.hero.counts[i] ?? 0} left={left} total={total} ver={ver} />);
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
        <MaterialShelf />
        <button type="button" class="sort" onClick={wearBetter}>
          换上更好的
        </button>
        <button type="button" class="sort" onClick={sortHeroBag}>
          整理
        </button>
      </div>
      {renderForgeBar()}
      <div class="inv-act">{renderSlots(0, BAG0)}</div>
      <div class="inv-head bag-head">
        <span class="bag-name" {...tipHandlers(tipOf('背包', undefined, () => ['只存放装备，不提供属性和套装效果']))}>
          背包 <small>无属性</small>
        </span>
        {renderBagSalvage()}
      </div>
      <div class="inv-bag">{renderSlots(BAG0, POT0)}</div>
      <div class="inv-pot">{renderSlots(POT0, G.hero.items.length)}</div>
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
  const c = soldierCombat(s, s.order.kind);
  c.rows.splice(c.rows.length - 1, 0, ...heroRows());
  return (
    <SelCard
      managed={s.ai ? 'hero' : undefined}
      icon={s.def.key}
      level={G.hero.level}
      name={s.def.name}
      power={heroPower()}
      onPortrait={() => camFocus(s.x, s.z)}
      main={
        <>
          <div class="bars">
            <HpLine hp={s.hp} mhp={s.def.hp} regen={regenBreakdown(s)} />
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
