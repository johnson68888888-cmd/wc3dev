// Wraps every entry of the command table: only the player's faction issues commands (a brain issues its own as its
// faction, unlogged), each marks what it touched for player priority (ai/touch-cmd.ts) and books the gold and wood it
// moved (run-stats.ts).

import { markTouched } from '../ai/touch-cmd.ts';
import { FACTION } from '../data/factions.ts';
import { runSettle } from '../meta/run-stats.ts';
import type { Cmd } from './commands.ts';
import { why } from './reason.ts';

type Entry = { validate?: (w: unknown, c: Cmd) => string | null; apply: (w: unknown, c: Cmd) => void };

export function guardCommands(table: object): void {
  for (const e of Object.values(table) as Entry[]) {
    const { apply, validate } = e;
    e.validate = (w, c) => ((c.f ?? FACTION.player) !== FACTION.player ? why('notYours') : (validate?.(w, c) ?? null));
    e.apply = (w, c) => {
      runSettle();
      markTouched(c);
      apply(w, c);
      runSettle();
    };
  }
}
