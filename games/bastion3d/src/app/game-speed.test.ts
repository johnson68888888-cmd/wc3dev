// Game speed: the fixed 20 Hz sim runs N× more steps per real second, capped per frame, with the same state hash.
import { createStepLoop } from '@wc3dev/core';
import { expect, test } from 'vitest';
import { GAME_SPEEDS, MAX_FRAME_STEPS } from '../data/settings.ts';
import { stateHash } from '../save/state-hash.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ, simStep } from '../sim/sim.ts';
import { parsePrefs } from './prefs.ts';
import { stepSpeed } from './speed.ts';

/** Steps run over `seconds` of real time at 60 fps, the way main.ts feeds the loop (`rdt * speed`). */
function stepsIn(speed: number, seconds: number): number {
  const loop = createStepLoop(SIM_HZ, MAX_FRAME_STEPS);
  let n = 0;
  for (let f = 0; f < seconds * 60; f++) n += loop.advance((1 / 60) * speed, () => {});
  return n;
}

test('speed scales steps per real second', () => {
  expect(GAME_SPEEDS.map((s) => stepsIn(s, 10))).toEqual([100, 200, 400, 600]);
});

test('a slow frame at 3x runs at most the cap, then drops the backlog', () => {
  const loop = createStepLoop(SIM_HZ, MAX_FRAME_STEPS);
  let worst = 0;
  for (let f = 0; f < 20; f++)
    worst = Math.max(
      worst,
      loop.advance(0.5 * 3, () => {}),
    );
  expect(worst).toBe(MAX_FRAME_STEPS);
  expect(loop.advance(0, () => {})).toBe(0);
});

test('state hash after N steps is the same at 1x and 3x', () => {
  const run = (speed: number): string => {
    newGame(1, 9);
    const loop = createStepLoop(SIM_HZ, MAX_FRAME_STEPS);
    while (G.step < 200) loop.advance((1 / 60) * speed, (dt) => simStep(dt));
    return `${G.step}|${stateHash()}`;
  };
  expect(run(3)).toBe(run(1));
});

test('hotkey steps clamp at the ends; the speed pref keeps only listed speeds', () => {
  expect([stepSpeed(1, 1), stepSpeed(3, 1), stepSpeed(1, -1), stepSpeed(0.5, -1)]).toEqual([2, 3, 0.5, 0.5]);
  expect(parsePrefs('{"speed":2}').speed).toBe(2);
  expect(parsePrefs('{"speed":5}').speed).toBe(1);
});
