// The scripted player wins a whole 简单 game: every wave ends, the boss dies, nothing stays stuck off the map.
import { expect, test } from 'vitest';
import { DIFFICULTIES, WAVES } from './data/game.ts';
import { playGame } from './playtest.ts';

test('a whole game played by the scripted player ends in a win', () => {
  const r = playGame(3, DIFFICULTIES[0].v);
  expect([r.end, r.wave]).toEqual(['won', WAVES]);
  expect(r.waves.map((w) => w.wave)).toEqual(Array.from({ length: WAVES + 1 }, (_, k) => k));
}, 120_000);
