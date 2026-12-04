// Template commands: the only way the player, UI, tests or replays change the world.
import type { CommandTable } from '@wc3dev/core';
import { GAME } from './data/game.ts';
import { inArena, spawnCoin } from './systems.ts';
import { resetWorld, type World } from './world.ts';

export type Cmd = { t: 'start' } | { t: 'move'; x: number; z: number };

export const COMMANDS: CommandTable<World, Cmd> = {
  start: {
    validate: (w) => (w.phase === 'play' ? 'already playing' : null),
    apply: (w) => {
      resetWorld(w);
      for (let i = 0; i < GAME.coinsStart; i++) spawnCoin(w);
      w.phase = 'play';
    },
  },
  move: {
    validate: (w) => (w.phase === 'play' ? null : 'not playing'),
    apply: (w, c) => {
      w.tx = inArena(c.x);
      w.tz = inArena(c.z);
    },
  },
};
