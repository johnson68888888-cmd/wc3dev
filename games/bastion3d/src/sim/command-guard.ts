// Wraps every entry of the command table: only the faction that owns a command issues it (the player, unless
// `owners` names another or 'any' faction; a brain issues its own as its faction, unlogged), each marks what it touched
// for player priority (ai/touch-cmd.ts) and books the gold and wood it moved (run-stats.ts).

import { announceTakeover, controlTargets } from '../ai/control-cmd.ts';
import { controlOn, playerDeputy } from '../ai/control-state.ts';
import { ISSUE } from '../ai/touch.ts';
import { markTouched } from '../ai/touch-cmd.ts';
import type { FactionId } from '../data/factions.ts';
import { runSettle } from '../meta/run-stats.ts';
import { SUPPORT_F } from '../sim/faction.ts';
import type { Cmd } from './commands.ts';
import { HUMAN } from './faction.ts';
import { G } from './game-state.ts';
import { why } from './reason.ts';

type Entry = { validate?: (w: unknown, c: Cmd) => string | null; apply: (w: unknown, c: Cmd) => void };

function allowedAlly(c: Cmd): boolean {
  return (
    ISSUE.ai &&
    G.rules.allies &&
    !G.out[SUPPORT_F] &&
    (c.t === 'order' || c.t === 'train' || c.t === 'build' || c.t === 'upgrade' || c.t === 'repair')
  );
}
export function guardCommands(table: object, owners: Readonly<Record<string, FactionId | 'any'>> = {}): void {
  for (const [key, e] of Object.entries(table) as [string, Entry][]) {
    const { apply, validate } = e;
    const owner = owners[key] ?? HUMAN;
    const mine = (c: Cmd): boolean =>
      c.f === SUPPORT_F ? allowedAlly(c) : owner === 'any' || (c.f ?? HUMAN) === owner;
    e.validate = (w, c) => {
      if (!mine(c)) return why('notYours');
      if (ISSUE.ai && c.f !== SUPPORT_F && !controlTargets(c)) return why('playerControl');
      return validate?.(w, c) ?? null;
    };
    e.apply = (w, c) => {
      runSettle();
      markTouched(c);
      const d = playerDeputy();
      const automatic = !ISSUE.ai && controlOn() && c.t !== 'ctl';
      const start = d.held.length;
      // Read the new order when starting the idle clock. Demolition needs the building while still alive.
      if (automatic && c.t === 'demolish') controlTargets(c);
      apply(w, c);
      if (automatic) {
        if (c.t !== 'demolish') controlTargets(c);
        announceTakeover(start);
      }
      runSettle();
    };
  }
}
