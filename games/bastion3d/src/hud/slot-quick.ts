// Inventory slot tips (live while shown) and quick actions: hold or Shift+click to keep upgrading, middle click to
// lock gear, and wearing every backpack piece that raises the hero's power (换上更好的).

import { GEAR_SLOTS, SLOT_NAME } from '../data/affixes.ts';
import { BAG0, POT0 } from '../data/hero.ts';
import { IDEF } from '../data/items.ts';
import { HUD } from '../data/view.ts';
import { upCheck } from '../gear/forge.ts';
import { gearSlot } from '../gear/gear.ts';
import { moveCheck } from '../gear/pickup.ts';
import { track } from '../gear/upgrade.ts';
import type { Carried } from '../heroes/hero.ts';
import { itemSell } from '../heroes/hero-shop.ts';
import { t } from '../i18n/t.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { why } from '../sim/reason.ts';
import { gearGain } from '../units/power.ts';
import { forgeItem, report } from './actions.ts';
import { openWorkshop } from './forge-panel.tsx';
import { gearTip, shopTip } from './gear-text.ts';
import { type ForgeAct, forgeMode, type ItemTip } from './state.ts';
import { showTip } from './tooltip.tsx';

const DRAG_HINT = t`拖到地面丢弃 · 拖到商店出售`;
const UP_HINT = t`点击强化 · 按住连续强化 · Shift+点击一直强化`;
const FORGE_HINT = t`点击执行 · 右键或 Esc 退出`;

/** Control hint tailored to what `it` can do where it sits (worn, backpack or consumable bar) and the forge mode. */
function slotHint(it: Carried, i: number): string {
  if (typeof it === 'string') return t`点击使用 · ${DRAG_HINT}`;
  const forge = forgeMode.peek();
  if (forge) return forge === 'gearUp' ? UP_HINT : FORGE_HINT;
  const lock = it.keep ? t`已锁定，中键解锁` : t`中键锁定`;
  return t`${i < BAG0 ? t`点击卸下` : t`点击穿上`} · ${DRAG_HINT} · Shift+点击 出售 · ${lock}`;
}

/** Slot i's item tip (gear with its power, against the gear its slot wears; in upgrade mode the next level); null
 *  when empty. */
function slotTip(i: number): ItemTip | null {
  const it = G.hero.items[i];
  if (!it) return null;
  if (typeof it === 'string') return shopTip(IDEF[it], t`出售 ${itemSell(it)} 金`, slotHint(it, i));
  return gearTip(it, slotHint(it, i), true, forgeMode.peek() === 'gearUp');
}
/** Hover: the slot's tip, rebuilt on every HUD refresh so an upgrade shows at once. */
export function slotHover(i: number, e: PointerEvent): void {
  if (slotTip(i)) showTip({ liveItem: () => slotTip(i) }, e);
  else showTip({ rich: { title: emptyName(i), lines: emptyLines(i) } }, e);
}

/** An empty slot's name: the worn slot (武器栏), a backpack or a consumable place. */
export const emptyName = (i: number): string =>
  i < BAG0 ? t`${SLOT_NAME[GEAR_SLOTS[i]]}栏` : i < POT0 ? t`背包空位` : t`消耗品空位`;
/** What an empty slot is for, and a worn slot's upgrade level that any gear worn there gets. */
function emptyLines(i: number): string[] {
  if (i >= POT0) return [t`在商店买的药水和卷轴放在这里，点击或按键使用`];
  if (i >= BAG0) return [t`捡到的装备先放在这里，点击穿上`];
  const up = track()[i];
  const lines = [t`穿上${SLOT_NAME[GEAR_SLOTS[i]]}装备`];
  if (up > 0) lines.push(t`部位强化 +${up}：穿在这里的装备按 +${up} 计，不超过装备品质的上限`);
  return lines;
}

/** The running hold-to-upgrade: its timer, slot, and whether it upgraded (the click that ends it is swallowed). */
const hold = { timer: 0, slot: -1, fired: false };

/** Upgrades the held slot once more and schedules the next; a refusal (shown) ends the hold. */
function holdTick(): void {
  if (forgeMode.peek() !== 'gearUp') {
    holdStop();
    return;
  }
  const ok = upCheck(hold.slot) === '';
  forgeItem('gearUp', hold.slot);
  hold.fired = true;
  if (ok) hold.timer = window.setTimeout(holdTick, HUD.holdMs.repeat);
  else hold.timer = 0;
}

/** Mouse down on gear in upgrade mode: after HUD.holdMs.delay it upgrades again and again until released. */
export function holdStart(slot: number): void {
  holdStop();
  hold.slot = slot;
  hold.fired = false;
  hold.timer = window.setTimeout(holdTick, HUD.holdMs.delay);
}

export function holdStop(): void {
  clearTimeout(hold.timer);
  hold.timer = 0;
}

/** True once after a hold upgraded: the click that ends it must not upgrade again. */
export function holdSwallow(): boolean {
  const f = hold.fired;
  hold.fired = false;
  return f;
}

/** Shift+click in upgrade mode: upgrades slot until it tops out or materials run short (that refusal shown). */
function upgradeAll(slot: number): void {
  let reason = '';
  for (let n = 0; n < 64; n++) {
    reason = upCheck(slot);
    if (reason) break;
    command({ t: 'gearUp', slot });
  }
  report(reason);
}

/** A click in forge mode: Shift+click in upgrade mode upgrades to the top, else the mode's one action. */
export function forgeClick(forge: Exclude<ForgeAct, ''>, slot: number, shift: boolean): void {
  if (forge === 'autoGear') return;
  if (forge === 'blood' || forge === 'reroll' || forge === 'promote' || forge === 'socket') openWorkshop(slot);
  else if (forge === 'gearUp' && shift) upgradeAll(slot);
  else forgeItem(forge, slot);
}

/** Middle click: locks or unlocks the gear in slot. */
export const keepItem = (slot: number): void => report(command({ t: 'gearKeep', slot }));

/** The backpack gear that raises power most when worn (-1: none raises it). */
function bestBagGear(): number {
  let best = -1;
  let gain = 0;
  for (let i = BAG0; i < POT0; i++) {
    const it = G.hero.items[i];
    if (typeof it !== 'object' || !it) continue;
    const d = gearGain(it);
    if (d > gain && moveCheck(i, gearSlot(it)) === '') {
      best = i;
      gain = d;
    }
  }
  return best;
}

/** 换上更好的: wears backpack gear while some piece raises the hero's power, best first (worn gear goes to its
 *  place in the backpack, gems stay with their gear). */
export function wearBetter(): void {
  let worn = 0;
  for (let n = 0; n < POT0; n++) {
    const i = bestBagGear();
    if (i < 0) break;
    const it = G.hero.items[i];
    if (typeof it !== 'object' || !it) break;
    if (command({ t: 'moveItem', from: i, to: gearSlot(it) })) break;
    worn++;
  }
  report(worn ? '' : why('noBetterGear'));
}
