// HUD and hotkey actions on the selection and the session (speed, sound, waves); results go to messages.
import type { HaltOrder, PointOrder } from '@wc3dev/rts/sim';
import { controlOn, playerDeputy } from '../ai/control-state.ts';
import { PREFS, setPref } from '../app/prefs.ts';
import { limitSpeed } from '../app/speed.ts';
import { Snd } from '../audio/sound.ts';
import { BLD, type Building } from '../buildings/buildings.ts';
import { cancelPlace, place } from '../buildings/place.ts';
import { damagedBuildings, repairTargets } from '../buildings/repair.ts';
import { researchAt } from '../buildings/research-state.ts';
import type { BuildingDef } from '../data/buildings.ts';
import { SALVAGE_BAG } from '../data/forge.ts';
import type { ItemKey } from '../data/items.ts';
import type { UnitDef, UnitKey } from '../data/units.ts';
import { HUD } from '../data/view.ts';
import { fxMarker } from '../fx/order-marker.ts';
import { heroUnit } from '../heroes/hero.ts';
import { selectNone } from '../input/picking.ts';
import { groupRecall, groupStore, sameKindBuildings, sel, subCycle } from '../input/selection.ts';
import { armySoldiers, doubleTap, nextIdle } from '../input/selection-quick.ts';
import { camFocus } from '../render/camera.ts';
import { canvas } from '../render/render.ts';
import { command } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import type { SoldierId, ZombieId } from '../sim/ids.ts';
import { ackSelected } from '../units/unit-ack.ts';
import type { Soldier } from '../units/units.ts';
import { Z } from '../zombies/zombies.ts';
import { focusSelection } from './cam-actions.ts';
import { refuse } from './deny.ts';
import { type Aim, aim, buildMenu, type ForgeAct, msg, refresh, SESSION } from './state.ts';

/** Keyboard focus back to the battlefield after a HUD click, so hotkeys keep working. */
export function focusGame(): void {
  canvas.focus();
}

/** Shows a refusal (if any) and refreshes the HUD. */
export function report(reason: string): void {
  if (reason) refuse(reason);
  refresh();
}

/** Sets the sim speed (0 = pause); a real speed is also remembered in the prefs. */
export function setSpeed(s: number): void {
  SESSION.speed = limitSpeed(s, !!playerDeputy().army);
  if (s > 0 && !SESSION.replay) setPref('speed', limitSpeed(s, false));
  refresh();
}
/** Resumes paused gameplay to 1× when the player issues a direct unit movement/combat/skill order. */
export function resumeIfPaused(): void {
  if (SESSION.speed === 0 && !SESSION.replay) setSpeed(1);
}

/** A hotkey speed change: the top bar is often out of mind, so a toast says it. */
export function announceSpeed(s: number): void {
  setSpeed(s);
  msg(s === 0 ? '已暂停' : `速度 ×${s}`);
}

export function toggleSound(): void {
  Snd.toggle();
  refresh();
}

export function callWave(): void {
  report(command({ t: 'callWave' }));
}

/** Gives one command per building; the refusal shows only when every building refused (the rest went ahead). */
function eachBuilding(bs: readonly Building[], cmd: (b: Building) => string): number {
  let ok = 0;
  let reason = '';
  for (const b of bs) {
    const r = cmd(b);
    if (r) reason ||= r;
    else ok++;
  }
  report(ok ? '' : reason);
  return ok;
}

/** The hero's inventory: buy at a shop nearby, use (drink), sell at a shop, move to another slot. */
export const buyItem = (item: ItemKey): void => report(command({ t: 'buy', item }));
export const useItem = (slot: number): void => report(command({ t: 'use', slot }));
export const sellItem = (slot: number): void => report(command({ t: 'sell', slot }));
export const dropItem = (slot: number): void => report(command({ t: 'dropItem', slot }));
/** A forge action on the gear in `slot` (hero-card.ts forge buttons, then a slot click). */
export const forgeItem = (t: Exclude<ForgeAct, '' | 'smith'>, slot: number): void => report(command({ t, slot }));
export const purifyItem = (slot: number): void => report(command({ t: 'purify', slot }));
export const sortHeroBag = (): void => report(command({ t: 'sortBag' }));
export const salvageBag = (): void => report(command({ t: 'salvageBag', q: PREFS.salvageQ }));
/** Steps the one-click salvage's top quality by `by`, round SALVAGE_BAG's range. */
export function stepSalvageQ(by: number): void {
  const n = SALVAGE_BAG.topQ + 1;
  setPref('salvageQ', (((PREFS.salvageQ + by) % n) + n) % n);
}
export const moveItemTo = (from: number, to: number): void => report(command({ t: 'moveItem', from, to }));
export const pickBoon = (index: number): void => report(command({ t: 'boon', index }));

/** One unit in each selected barracks or altar (WC3 multi-building training). */
export function trainSelected(unit: UnitKey): void {
  eachBuilding(sameKindBuildings(), (b) => command({ t: 'train', id: b.id, unit }));
}

/** Cancels queue entry `index` of building b (refunded in full). */
export function cancelTrainAt(b: Building, index: number): void {
  report(command({ t: 'cancelTrain', id: b.id, index }));
  focusGame();
}

const queuedSelected = (): Building[] =>
  [...sel.bs].filter((b) => b.alive && (b.queue.length > 0 || !!researchAt(b.id)));
/** A selected building is training something: Esc trims its queue. */
export const hasQueued = (): boolean => queuedSelected().length > 0;
/** Esc / Backspace: cancels the last queue entry of each selected training building; false when none has one. */
export function cancelLastQueued(): boolean {
  const qs = queuedSelected();
  for (const b of qs) {
    if (b.queue.length) report(command({ t: 'cancelTrain', id: b.id, index: b.queue.length - 1 }));
    else report(command({ t: 'cancelResearch', id: b.id }));
  }
  return qs.length > 0;
}

/** What a repair fixes: the selected buildings with their wall runs, or every damaged building when nothing is
 *  selected. */
export function repairList(): Building[] {
  if (sel.units.size) return [];
  if (!sel.bs.size) return damagedBuildings();
  return [...new Set([...sel.bs].flatMap((b) => (b.alive && b.done ? repairTargets(b) : [])))];
}

export function repairSelected(): void {
  const ids = repairList().map((x) => x.id);
  const all = !sel.bs.size && controlOn();
  report(command(all ? { t: 'repair', ids, all } : { t: 'repair', ids }));
}

const selIds = (): SoldierId[] => [...sel.units].map((s) => s.id);

/** Orders the selected soldiers to (x, z) (`queued`: after their queued orders), else moves the selected barracks'
 *  rally points there; the move marker shows when the command is accepted. False when nothing selected takes orders. */
export function orderSelected(kind: PointOrder, x: number, z: number, queued = false): boolean {
  if (sel.units.size) {
    const reason = command({ t: 'order', kind, ids: selIds(), x, z, ...(queued && { queued: true as const }) });
    report(reason);
    if (!reason) {
      fxMarker(x, z, kind === 'attack');
      ackSelected('order');
    }
    return true;
  }
  const rally = sameKindBuildings().filter((b) => b.def.trains);
  if (!rally.length) return false;
  if (eachBuilding(rally, (b) => command({ t: 'rally', id: b.id, x, z }))) fxMarker(x, z);
  return true;
}

/** The selected training buildings rally onto friendly soldier `s` (new units go to where it stands); false when no
 *  training building is selected. */
export function rallyOnUnit(s: Soldier): boolean {
  if (sel.units.size) return false;
  const rally = sameKindBuildings().filter((b) => b.def.trains);
  if (!rally.length) return false;
  eachBuilding(rally, (b) => command({ t: 'rally', id: b.id, x: s.x, z: s.z, unit: s.id }));
  return true;
}

/** The selected soldiers attack zombie `zid` (`queued`: after their queued orders). False when none is selected. */
export function attackSelected(zid: ZombieId, queued = false): boolean {
  if (!sel.units.size) return false;
  const reason = command({ t: 'attack', ids: selIds(), zid, ...(queued && { queued: true as const }) });
  report(reason);
  const i = Z.id.indexOf(zid);
  if (!reason) ackSelected('order');
  if (!reason && i >= 0) fxMarker(Z.x[i], Z.z[i], true);
  return true;
}

/** Command card / hotkey: stop and hold act at once, the point orders wait for a target click (`aim`). */
export function giveOrder(kind: PointOrder | HaltOrder): void {
  if (!sel.units.size) return;
  if (kind === 'stop' || kind === 'hold') {
    const reason = command({ t: 'halt', kind, ids: selIds() });
    report(reason);
    if (!reason) ackSelected('order');
  } else aim.value = kind;
}

/** The order or skill waiting for a target, now taken (null when none). */
export function takeAim(): Aim | null {
  const kind = aim.value;
  aim.value = null;
  return kind;
}

/** Shows the build page of the command card (stops placing a building first); works from any selection. */
export function openBuildMenu(): void {
  if (place.key) cancelPlace();
  buildMenu.value = true;
  refresh();
}

/** Back from the build page: stops placing and closes the menu. */
export function closeBuildMenu(): void {
  if (place.key) cancelPlace();
  buildMenu.value = false;
  refresh();
}

export function upgradeSelected(): void {
  eachBuilding(sameKindBuildings(), (b) => command({ t: 'upgrade', id: b.id }));
}

export function demolishSelected(): void {
  if (eachBuilding([...sel.bs], (b) => command({ t: 'demolish', id: b.id }))) selectNone();
}

/** Keeps only the selected soldiers or buildings of one kind. */
export function selectKind(def: UnitDef | BuildingDef): void {
  for (const s of sel.units) if (s.def !== def) sel.units.delete(s);
  for (const b of sel.bs) if (b.def !== def) sel.bs.delete(b);
  refresh();
}

/** Grid click on one selected building: keep only it, or (`drop`) take it out of the selection. */
export function selectBuilding(b: Building, drop: boolean): void {
  if (!drop) sel.bs.clear();
  if (drop) sel.bs.delete(b);
  else sel.bs.add(b);
  refresh();
}

/** Grid click on one selected soldier: keep only it, or (`drop`) take it out of the selection. */
export function selectUnit(s: Soldier, drop: boolean): void {
  if (!drop) sel.units.clear();
  if (drop) sel.units.delete(s);
  else sel.units.add(s);
  if (!drop) ackSelected('select');
  refresh();
}

/** Ctrl+A / F2 and the card's 全选士兵: every soldier on the field; buildings and a zombie drop out. */
export function selectAllSoldiers(): void {
  selectNone();
  for (const s of armySoldiers()) sel.units.add(s);
  ackSelected('select');
  refresh();
}

/** F1: selects the hero (twice within `HUD.groupJumpMs` jumps camera); when fallen, selects & jumps to the altar. */
export function selectHero(): void {
  const h = heroUnit();
  if (!h) {
    if (!G.hero.summoned) return;
    const altar = BLD.find((b) => b.alive && b.def.key === 'altar');
    if (!altar) return;
    selectNone();
    sel.bs.add(altar);
    camFocus(altar.x, altar.z);
    refresh();
    return;
  }
  selectNone();
  sel.units.add(h);
  ackSelected('select');
  if (doubleTap(lastTap, HERO_TAP, performance.now(), HUD.groupJumpMs)) focusSelection();
  refresh();
}

/** Period: selects the next idle soldier after the one selected now (cycling); no idle soldier: nothing changes. */
export function selectIdle(): void {
  const cur = sel.units.size === 1 && !sel.bs.size ? [...sel.units][0] : undefined;
  const s = nextIdle(cur);
  if (!s) return;
  selectNone();
  sel.units.add(s);
  ackSelected('select');
  refresh();
}

/** Tab / Shift+Tab: the next / previous kind of a mixed selection becomes the active subgroup. */
export function cycleSubgroup(back: boolean): void {
  if (subCycle(back ? -1 : 1)) refresh();
}

const HERO_TAP = -2;
const lastTap = { id: -1, t: 0 };
/** Selects control group n; recalling the same group again within `HUD.groupJumpMs` also moves the camera there. */
export function recallGroup(n: number): void {
  if (!groupRecall(n)) return;
  if (doubleTap(lastTap, n, performance.now(), HUD.groupJumpMs)) focusSelection();
  refresh();
}

/** Stores the selection as control group n (`add`: the selected soldiers join it). */
export function storeGroup(n: number, add: boolean): void {
  if (groupStore(n, add)) refresh();
}
