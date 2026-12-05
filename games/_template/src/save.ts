// Save / load: plain data (structuredClone / IndexedDB / postMessage safe); a loaded game continues like the original.
import type { Recorded, SoASave } from '@wc3dev/core';
import type { Cmd } from './commands.ts';
import { createSim, type Sim } from './sim.ts';
import type { Coin, World } from './world.ts';

/** Bump when the shape of `Save` or the meaning of a field changes; older saves are refused. */
const SAVE_VERSION = 1;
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

/** A new sim in the saved state, or null for a save from another version. */
export function loadSim(s: Save, onReject?: (cmd: Cmd, why: string) => void): Sim | null {
  if (s.v !== SAVE_VERSION) return null;
  const sim = createSim(s.seed, onReject);
  const w = sim.world;
  Object.assign(w, s.world);
  w.coins.load(s.coins);
  w.rng.state = s.rng;
  sim.loop.reset(s.step);
  sim.cmds.restore(s.log);
  return sim;
}
