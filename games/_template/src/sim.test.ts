// Template rules, one test each, driven only through commands; plus replay determinism.
import { replayer } from '@wc3dev/core';
import { describe, expect, it } from 'vitest';
import { createSim, EV, GAME, type Sim } from './sim.ts';

const started = (seed = 1): Sim => {
  const sim = createSim(seed);
  sim.cmds.push({ t: 'start' });
  sim.steps(1);
  return sim;
};
const kinds = (sim: Sim): number[] => Array.from(sim.world.events.kind.subarray(0, sim.world.events.n));

describe('template rules', () => {
  it('start places the opening coins and begins the round', () => {
    const sim = started();
    expect(sim.world.phase).toBe('play');
    expect(sim.world.coins.count).toBe(GAME.coinsStart);
  });

  it('the player walks to the target at its speed and stays in the arena', () => {
    const sim = started();
    sim.cmds.push({ t: 'move', x: 100, z: 0 });
    sim.steps(GAME.hz);
    expect(sim.world.x).toBeCloseTo(GAME.speed, 5);
    sim.steps(GAME.hz * 10);
    expect(sim.world.x).toBe(GAME.arena);
  });

  it('touching a coin removes it and scores', () => {
    const sim = started();
    const w = sim.world;
    const i = w.coins.alive.indexOf(1);
    sim.cmds.push({ t: 'move', x: w.coins.cols.x[i] as number, z: w.coins.cols.z[i] as number });
    const before = w.coins.count;
    while (w.score === 0) sim.steps(1);
    const e = w.events;
    const k = Array.from(e.kind.subarray(0, e.n)).indexOf(EV.pickup);
    expect(e.id[k]).toBe(i);
    expect(w.coins.alive[i]).toBe(0);
    expect(w.coins.count).toBeLessThanOrEqual(before);
    expect(w.score).toBe(GAME.coinScore);
  });

  it('a new coin appears every spawnEvery seconds, up to coinsMax', () => {
    const sim = started();
    sim.steps(Math.round(GAME.spawnEvery * 3 * GAME.hz));
    expect(sim.world.coins.count).toBe(GAME.coinsStart + 3);
    sim.steps(GAME.hz * 30);
    expect(sim.world.coins.count).toBeLessThanOrEqual(GAME.coinsMax);
  });

  it('the round ends after its duration and then ignores moves', () => {
    const rejected: string[] = [];
    const sim = createSim(1, (_c, why) => rejected.push(why));
    sim.cmds.push({ t: 'start' });
    sim.steps(GAME.duration * GAME.hz + 1);
    expect(sim.world.phase).toBe('over');
    expect(kinds(sim)).toContain(EV.over);
    sim.cmds.push({ t: 'move', x: 1, z: 1 });
    sim.steps(1);
    expect(rejected).toEqual(['not playing']);
  });
});

describe('determinism', () => {
  const play = (sim: Sim): void => {
    sim.cmds.push({ t: 'start' });
    for (let k = 0; k < 40; k++) {
      sim.steps(7);
      sim.cmds.push({ t: 'move', x: Math.sin(k) * 10, z: Math.cos(k * 1.3) * 10 });
    }
    sim.steps(50);
  };

  it('replaying the command log from the seed gives the same state hash', () => {
    const a = createSim(42);
    play(a);
    const b = createSim(42);
    const feed = replayer(a.cmds.log);
    for (let s = 0; s < a.loop.step; s++) {
      feed(s + 1, (c) => b.cmds.push(c));
      b.steps(1);
    }
    expect(b.hash()).toBe(a.hash());
  });

  it('another seed gives another game', () => {
    const a = createSim(1);
    const b = createSim(2);
    play(a);
    play(b);
    expect(a.hash()).not.toBe(b.hash());
  });

  it('a restart with the same seed replays the same round', () => {
    const sim = createSim(7);
    play(sim);
    const first = sim.hash();
    sim.steps(GAME.duration * GAME.hz);
    play(sim);
    expect(sim.hash()).toBe(first);
  });
});
