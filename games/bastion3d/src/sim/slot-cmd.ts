// Validation shared by inventory commands.
import { slotOk } from '../heroes/hero.ts';
import type { G } from './game-state.ts';
import { why } from './reason.ts';

type World = typeof G;
/** Command entry for an inventory-slot action: checks `slotOk` before calling `check` / `apply`. */
interface SlotEntry {
  validate: (_w: World, c: { slot: number }) => string | null;
  apply: (_w: World, c: { slot: number }) => void;
}
export function slotCmd(check: (slot: number) => string, apply: (slot: number) => void): SlotEntry {
  return {
    validate: (_w, c) => (slotOk(c.slot) ? check(c.slot) || null : why('noSlot')),
    apply: (_w, c) => apply(c.slot),
  };
}
