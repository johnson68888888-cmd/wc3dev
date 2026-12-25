// More whole games won by the scripted player (playtest.test.ts), in a file of their own so both run at once.
import { expect, test } from 'vitest';
import { DIFFICULTIES, WAVES } from '../data/game.ts';
import { playGame } from './playtest.ts';

test.each([4, 5])(
  'a whole game played by the scripted player on seed %i ends in a win',
  (seed) => {
    const r = playGame(seed, DIFFICULTIES[0].v);
    expect([r.end, r.wave]).toEqual(['won', WAVES]);
    expect(r.waves.map((w) => w.wave)).toEqual(Array.from({ length: WAVES + 1 }, (_, k) => k));
  },
  120_000,
);
