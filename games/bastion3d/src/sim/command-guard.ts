// Wraps every entry of the command table: only the faction that owns a command issues it (the player, unless
// `owners` names another or 'any' faction; a brain issues its own as its faction, unlogged), each marks what it touched
// for player priority (ai/touch-cmd.ts) and books the gold and wood it moved (run-stats.ts).

import { markTouched } from '../ai/touch-cmd.ts';
import type { FactionId } from '../data/factions.ts';
import { runSettle } from '../meta/run-stats.ts';
import type { Cmd } from './commands.ts';
import { HUMAN } from './faction.ts';
import { why } from './reason.ts';

type Entry = { validate?: (w: unknown, c: Cmd) => string | null; apply: (w: unknown, c: Cmd) => void };

export function guardCommands(table: object, owners: Readonly<Record<string, FactionId | 'any'>> = {}): void {
  for (const [key, e] of Object.entries(table) as [string, Entry][]) {
    const { apply, validate } = e;
    const owner = owners[key] ?? HUMAN;
    const mine = (c: Cmd): boolean => owner === 'any' || (c.f ?? HUMAN) === owner;
    e.validate = (w, c) => (mine(c) ? (validate?.(w, c) ?? null) : why('notYours'));
    e.apply = (w, c) => {
      runSettle();
      markTouched(c);
      apply(w, c);
      runSettle();
    };
  }
}
