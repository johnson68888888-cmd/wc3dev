// Save / load: plain data (structuredClone / IndexedDB / postMessage safe); a loaded game continues like the original.
import type { Recorded, SoASave } from '@wc3dev/core';
import type { Cmd } from './commands.ts';
import type { Sim } from './sim.ts';
import type { Coin, World } from './world.ts';

/** Bump when the shape of `Save` or the meaning of a field changes; older saves are refused. */
export const SAVE_VERSION = 1;
const FIELDS = [
  'phase',
  'time',
  'score',
  'x',
  'z',
  'px',
  'pz',
  'tx',
  'tz',
  'spawnCd',
] as const satisfies (keyof World)[];

export type Save = {
  v: number;
  seed: number;
  step: number;
  world: Pick<World, (typeof FIELDS)[number]>;
  coins: SoASave<Coin>;
  rng: number;
  log: Recorded<Cmd>[];
};

export function saveSim(sim: Sim): Save {
  const w = sim.world;
  const world = Object.fromEntries(FIELDS.map((k) => [k, w[k]])) as Save['world'];
  const log = structuredClone(sim.cmds.log as Recorded<Cmd>[]);
  return { v: SAVE_VERSION, seed: w.seed, step: sim.loop.step, world, coins: w.coins.save(), rng: w.rng.state, log };
}

/** Puts `sim` into the saved state (view and HUD keep their references); false for a save from another version. */
export function loadSave(sim: Sim, s: Save): boolean {
  if (s.v !== SAVE_VERSION) return false;
  const w = sim.world;
  Object.assign(w, s.world);
  w.seed = s.seed;
  w.coins.load(s.coins);
  w.rng.state = s.rng;
  sim.loop.reset(s.step);
  sim.cmds.restore(s.log);
  return true;
}
