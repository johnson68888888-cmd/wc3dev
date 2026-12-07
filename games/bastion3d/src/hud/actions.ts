// HUD and hotkey actions on the selection and the session (speed, sound, waves); results go to messages.
import { camFocus } from '../camera.ts';
import { command } from '../commands.ts';
import type { UnitDef, UnitKey } from '../data/units.ts';
import { HUD } from '../data/view.ts';
import { selectNone } from '../picking.ts';
import { canvas } from '../render.ts';
import { damagedBuildings, repairTargets } from '../repair.ts';
import { groupRecall, groupStore, sel, selCenter } from '../selection.ts';
import { Snd } from '../sound.ts';
import { fxMarker } from '../unit-view.ts';
import { SOL, type Soldier } from '../units.ts';
import { msg, refresh, SESSION } from './state.ts';

/** Keyboard focus back to the battlefield after a HUD click, so hotkeys keep working. */
export function focusGame(): void {
  canvas.focus();
}

function report(reason: string): void {
  if (reason) msg(reason);
  refresh();
}

export function setSpeed(s: number): void {
  SESSION.speed = s;
  refresh();
}

export function toggleSound(): void {
  Snd.toggle();
  refresh();
}

export function callWave(): void {
  report(command({ t: 'callWave' }));
}

export function trainSelected(unit: UnitKey): void {
  if (sel.b) report(command({ t: 'train', id: sel.b.id, unit }));
}

/** Selected building (its wall run), or every damaged building when nothing is selected. */
export function repairSelected(): void {
  const b = sel.b?.alive ? sel.b : null;
  const list = b ? (b.done ? repairTargets(b) : []) : sel.units.size ? [] : damagedBuildings();
  report(command({ t: 'repair', ids: list.map((x) => x.id) }));
}

/** Sends the selected soldiers to (x, z), else moves a selected barracks' rally point there; the move marker shows
 *  when the command is accepted. False when nothing selected takes orders. */
export function orderSelected(x: number, z: number): boolean {
  let reason: string;
  if (sel.units.size) reason = command({ t: 'order', kind: 'attack', ids: [...sel.units].map((s) => s.id), x, z });
  else if (sel.b?.def.key === 'barracks') reason = command({ t: 'rally', id: sel.b.id, x, z });
  else return false;
  if (reason) report(reason);
  else fxMarker(x, z);
  return true;
}

export function upgradeSelected(): void {
  if (sel.b) report(command({ t: 'upgrade', id: sel.b.id }));
}

export function demolishSelected(): void {
  if (!sel.b || command({ t: 'demolish', id: sel.b.id })) return;
  selectNone();
  refresh();
}

/** Keeps only the selected soldiers of one kind. */
export function selectKind(def: UnitDef): void {
  for (const s of sel.units) if (s.def !== def) sel.units.delete(s);
  refresh();
}

/** Grid click on one selected soldier: keep only it, or (`drop`) take it out of the selection. */
export function selectUnit(s: Soldier, drop: boolean): void {
  if (!drop) sel.units.clear();
  if (drop) sel.units.delete(s);
  else sel.units.add(s);
  refresh();
}

export function selectAllSoldiers(): void {
  selectNone();
  for (const s of SOL) if (s.alive) sel.units.add(s);
  refresh();
}

/** Camera to the selected soldiers or building. */
export function focusSelection(): void {
  const c = selCenter();
  if (c) camFocus(c.x, c.z);
}

const lastRecall = { n: -1, t: 0 };
/** Selects control group n; recalling the same group again within `HUD.groupJumpMs` also moves the camera there. */
export function recallGroup(n: number): void {
  if (!groupRecall(n)) return;
  const now = performance.now();
  if (lastRecall.n === n && now - lastRecall.t < HUD.groupJumpMs) focusSelection();
  lastRecall.n = n;
  lastRecall.t = now;
  refresh();
}

/** Stores the selection as control group n (`add`: the selected soldiers join it). */
export function storeGroup(n: number, add: boolean): void {
  if (groupStore(n, add)) refresh();
}
