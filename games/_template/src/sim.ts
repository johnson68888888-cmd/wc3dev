// Template sim: fixed-step loop + command queue + systems over one world; no DOM, no three (runs in Workers).
import { type Commands, createCommands, createHasher, createStepLoop, type StepLoop } from '@wc3dev/core';
import { type Cmd, COMMANDS } from './commands.ts';
import { GAME } from './data/game.ts';
import { SYSTEMS } from './systems.ts';
import { createWorld, type World } from './world.ts';

export type { Cmd } from './commands.ts';
export { GAME } from './data/game.ts';
export { EV } from './events.ts';
export type { Phase } from './world.ts';

export type Sim = {
  readonly world: World;
  readonly loop: StepLoop;
  readonly cmds: Commands<World, Cmd>;
  /** Adds real seconds and runs the due steps; returns how many ran. */
  advance(seconds: number): number;
  /** Runs exactly n steps (tests, replays). */
  steps(n: number): void;
  /** State hash for replay and determinism tests. */
  hash(): string;
};

export function createSim(seed: number, onReject?: (cmd: Cmd, why: string) => void): Sim {
  const world = createWorld(seed);
  const loop = createStepLoop(GAME.hz);
  const cmds = createCommands(COMMANDS, onReject);
  const run = (dt: number, step: number): void => {
    cmds.flush(world, step);
    if (world.phase !== 'play') return;
    for (let i = 0; i < SYSTEMS.length; i++) SYSTEMS[i](world, dt);
  };
  return {
    world,
    loop,
    cmds,
    advance: (seconds) => loop.advance(seconds, run),
    steps(n) {
      for (let i = 0; i < n; i++) loop.advance(loop.dt, run);
    },
    hash: () => hashWorld(world),
  };
}

function hashWorld(w: World): string {
  const h = createHasher().str(w.phase).num(w.time).num(w.score).num(w.x).num(w.z).num(w.tx).num(w.tz);
  h.num(w.spawnCd).num(w.rng.state).arr(w.coins.alive, w.coins.end);
  return h.arr(w.coins.cols.x, w.coins.end).arr(w.coins.cols.z, w.coins.end).hex();
}
