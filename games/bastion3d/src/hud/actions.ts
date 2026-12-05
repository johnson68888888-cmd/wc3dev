// HUD and hotkey actions on the selection and the session (speed, sound, waves); results go to messages.
import { command } from '../commands.ts';
import type { UnitKey } from '../data/units.ts';
import { G } from '../game-state.ts';
import { selectNone } from '../place.ts';
import { canvas } from '../render.ts';
import { damagedBuildings, repairTargets } from '../repair.ts';
import { sel } from '../selection.ts';
import { Snd } from '../sound.ts';
import { SOL } from '../units.ts';
import { msg, refresh } from './state.ts';

/** Keyboard focus back to the battlefield after a HUD click, so hotkeys keep working. */
export function focusGame(): void {
  canvas.focus();
}

function report(reason: string): void {
  if (reason) msg(reason);
  refresh();
}

export function setSpeed(s: number): void {
  G.speed = s;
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

export function upgradeSelected(): void {
  if (sel.b) report(command({ t: 'upgrade', id: sel.b.id }));
}

export function demolishSelected(): void {
  if (!sel.b || command({ t: 'demolish', id: sel.b.id })) return;
  selectNone();
  refresh();
}

export function selectAllSoldiers(): void {
  selectNone();
  for (const s of SOL) if (s.alive) sel.units.add(s);
  refresh();
}
