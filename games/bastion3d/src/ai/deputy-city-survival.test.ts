// Compare complete city-only runs on the same seeds with the deputy off and on.
import { expect, test } from 'vitest';
import { command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { until } from './deputy-run-fixture.ts';

test.each([5, 17, 42])(
  'normal seed %i, L3 at least doubles unattended survival',
  (seed) => {
    let baseline = 0;
    for (const on of [false, true]) {
      newGame(1, seed);
      if (on) expect(command({ t: 'deputy', level: 3, on })).toBe('');
      until(24000);
      if (on) expect(G.time).toBeGreaterThan(2 * baseline);
      else {
        expect(G.over).toBe(true);
        baseline = G.time;
      }
    }
  },
  90000,
);
