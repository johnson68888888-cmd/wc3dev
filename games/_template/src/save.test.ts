// Template save / load: a structured-clone round trip continues exactly like the original game, restarts replay its seed.
import { describe, expect, it } from 'vitest';
import { loadSave, type Save, saveSim } from './save.ts';
import { createSim, GAME, type Sim } from './sim.ts';

/** Starts a game, wanders, then stops right after a pickup so the coin store has a free slot. */
function played(seed: number): Sim {
  const sim = createSim(seed);
  const w = sim.world;
  sim.cmds.push({ t: 'start' });
  for (let i = 0; i < 6; i++) {
    sim.cmds.push({ t: 'move', x: (i % 3) * 4 - 4, z: (i % 2) * 6 - 3 });
    sim.steps(GAME.hz * 2);
  }
  const i = w.coins.alive.indexOf(1);
  sim.cmds.push({ t: 'move', x: w.coins.cols.x[i] as number, z: w.coins.cols.z[i] as number });
  const score = w.score;
  while (w.score === score) sim.steps(1);
  return sim;
}
const drive = (sim: Sim): string => {
  sim.cmds.push({ t: 'move', x: 5, z: -5 });
  sim.steps(GAME.hz * 3);
  return sim.hash();
};

describe('template save / load', () => {
  it('a loaded copy has the same state and stays in step with the original', () => {
    const sim = played(7);
    expect(saveSim(sim).coins.free.length).toBeGreaterThan(0);
    const copy = createSim(99);
    expect(loadSave(copy, structuredClone(saveSim(sim)))).toBe(true);
    expect(copy.hash()).toBe(sim.hash());
    expect(copy.loop.step).toBe(sim.loop.step);
    expect(copy.cmds.log).toEqual(sim.cmds.log);
    expect(drive(copy)).toBe(drive(sim));
  });

  it('restarting a loaded game replays the saved seed', () => {
    const copy = createSim(99);
    loadSave(copy, saveSim(played(3)));
    copy.steps(GAME.duration * GAME.hz);
    expect(copy.world.phase).toBe('over');
    copy.cmds.push({ t: 'start' });
    copy.steps(1);
    const fresh = createSim(3);
    fresh.cmds.push({ t: 'start' });
    fresh.steps(1);
    expect(copy.hash()).toBe(fresh.hash());
  });

  it('refuses a save from another version and leaves the sim alone', () => {
    const s: Save = { ...saveSim(played(1)), v: -1 };
    const sim = createSim(2);
    const before = sim.hash();
    expect(loadSave(sim, s)).toBe(false);
    expect(sim.hash()).toBe(before);
  });
});
