// The player's orders to the machines: their current on or off, and the overloader's rush.
import type { CommandTable } from '@wc3dev/core';
import { BLD, type Building } from '../buildings/buildings.ts';
import type { FactionId } from '../data/factions.ts';
import { OVERLOAD } from '../data/sky-grid.ts';
import { HUMAN } from '../sim/faction.ts';
import type { G } from '../sim/game-state.ts';
import type { BuildingId } from '../sim/ids.ts';
import { why } from '../sim/reason.ts';
import { mechOf, type Works, worksOf } from './grid.ts';

export type MechCmd = { t: 'mechPower'; ids: BuildingId[]; on: boolean } | { t: 'overload'; id: BuildingId };

/** The works of a machine that draws current and is `f`'s. */
function drawn(id: BuildingId, f: FactionId = HUMAN): Works | undefined {
  const b: Building | undefined = BLD[id];
  const w = b?.alive && b.f === f ? worksOf(b) : undefined;
  return w && mechOf(w).power < 0 ? w : undefined;
}
function overloadCheck(w: Works | undefined): string {
  if (!w || mechOf(w).id !== 'P04') return why('notYours');
  if (!w.run) return why('noPower');
  return w.cool > 0 ? why('rushWait') : '';
}
export const MECH_COMMANDS: CommandTable<typeof G, MechCmd & { f?: FactionId }> = {
  mechPower: {
    validate: (_w, c) => (Array.isArray(c.ids) && c.ids.some((id) => drawn(id, c.f)) ? null : why('notYours')),
    apply: (_w, c) => {
      for (const id of c.ids) {
        const w = drawn(id, c.f);
        if (w) w.off = !c.on;
      }
    },
  },
  overload: {
    validate: (_w, c) => overloadCheck(drawn(c.id, c.f)) || null,
    apply: (_w, c) => Object.assign(drawn(c.id, c.f) as Works, { rush: OVERLOAD.lasts, cool: OVERLOAD.wait }),
  },
};
