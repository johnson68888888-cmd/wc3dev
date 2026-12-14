// Runs a brain's command through the same command table as the player, unlogged: the brain runs inside the step, so
// a replay decides the same again (a logged copy would apply twice).

import { CMD, type Cmd } from '../sim/commands.ts';
import { G } from '../sim/game-state.ts';
import { ISSUE } from './touch.ts';

/** Validates and applies `c` now; '' on success, else the reason code. */
export function issue(c: Cmd): string {
  ISSUE.ai = true;
  try {
    return CMD.exec(G, c) ?? '';
  } finally {
    ISSUE.ai = false;
  }
}
