// Wraps every entry of the command table: only the faction that owns a command issues it (the player, unless
// `owners` names another; a brain issues its own as its faction, unlogged), each marks what it touched for player
// priority (ai/touch-cmd.ts) and books the gold and wood it moved (run-stats.ts).

import { markTouched } from '../ai/touch-cmd.ts';
import { FACTION, type FactionId } from '../data/factions.ts';
import { runSettle } from '../meta/run-stats.ts';
import type { Cmd } from './commands.ts';
import { why } from './reason.ts';

type Entry = { validate?: (w: unknown, c: Cmd) => string | null; apply: (w: unknown, c: Cmd) => void };

export function guardCommands(table: object, owners: Readonly<Record<string, FactionId>> = {}): void {
  for (const [key, e] of Object.entries(table) as [string, Entry][]) {
    const { apply, validate } = e;
    const owner = owners[key] ?? FACTION.player;
    e.validate = (w, c) => ((c.f ?? FACTION.player) !== owner ? why('notYours') : (validate?.(w, c) ?? null));
    e.apply = (w, c) => {
      runSettle();
      markTouched(c);
      apply(w, c);
      runSettle();
    };
  }
}
