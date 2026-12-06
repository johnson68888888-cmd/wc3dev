// Many rounds under random commands (rejections allowed): the world must stay consistent all the way.
import { rng } from '@wc3dev/core';
import { expect, it } from 'vitest';
import { type Cmd, createSim, GAME, type Sim } from './sim.ts';

/** Some command a player could send: mostly moves, some far outside the arena; now and then a (re)start. */
function randomCmd(r: () => number): Cmd {
  if (r() < 0.05) return { t: 'start' };
  return { t: 'move', x: (r() * 2 - 1) * GAME.arena * 1.5, z: (r() * 2 - 1) * GAME.arena * 1.5 };
}

function checkWorld(sim: Sim): void {
  const w = sim.world;
  const a = GAME.arena;
  for (const v of [w.x, w.z, w.tx, w.tz]) expect(Math.abs(v) <= a, `player / target ${v} in the arena`).toBe(true);
  expect(w.time >= 0 && w.time <= GAME.duration, `time ${w.time}`).toBe(true);
  expect(w.score >= 0 && w.score % GAME.coinScore === 0, `score ${w.score}`).toBe(true);
  const c = w.coins;
  let alive = 0;
  for (let i = 0; i < c.end; i++) {
    if (!c.alive[i]) continue;
    alive++;
    expect(Math.abs(c.cols.x[i]) <= a && Math.abs(c.cols.z[i]) <= a, `coin ${i} in the arena`).toBe(true);
  }
  expect(alive, 'coins.count').toBe(c.count);
  expect(c.count <= GAME.coinsMax, `${c.count} coins`).toBe(true);
}

it('random commands keep the world consistent over many rounds', () => {
  const sim = createSim(3);
  const r = rng(11);
  const rounds = new Set<number>();
  for (let i = 0; i < GAME.hz * GAME.duration * 6; i++) {
    if (i % 5 === 0) sim.cmds.push(randomCmd(r));
    sim.steps(1);
    sim.world.events.clear();
    checkWorld(sim);
    if (sim.world.phase === 'over') rounds.add(sim.world.score);
  }
  // the random player finished rounds and scored in them
  expect(rounds.size).toBeGreaterThan(0);
  expect(Math.max(...rounds)).toBeGreaterThan(0);
});
