// The scripted player wins whole 简单 games on several seeds (two more in playtest-more.test.ts, to run beside these):
// every wave ends, the boss dies, nothing stays stuck off the map.
import { expect, test } from 'vitest';
import { DIFFICULTIES, WAVES } from '../data/game.ts';
import { playGame } from './playtest.ts';

test.each([1, 2])(
  'a whole game played by the scripted player on seed %i ends in a win',
  (seed) => {
    const r = playGame(seed, DIFFICULTIES[0].v);
    expect([r.end, r.wave]).toEqual(['won', WAVES]);
    expect(r.waves.map((w) => w.wave)).toEqual(Array.from({ length: WAVES + 1 }, (_, k) => k));
  },
  120_000,
);
