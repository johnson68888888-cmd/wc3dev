// Separate complete scenarios from deputy-run.test.ts so Vitest can distribute them across workers.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { command } from '../sim/commands.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { SIM_HZ } from '../sim/sim.ts';
import { until } from './deputy-run-fixture.ts';

test.each([6, 18])(
  'normal seed %i, city and hero both delegated outlive the fifth wave',
  (seed) => {
    newGame(1, seed);
    command({ t: 'deputy', level: 3, on: true });
    command({ t: 'heroPilot', on: true, choose: true });
    until(20 * SIM_HZ);
    const altar = BLD.find((b) => b.def.key === 'altar' && b.done);
    if (!altar) throw Error('no altar');
    expect(command({ t: 'train', id: altar.id, unit: 'hero' })).toBe('');
    until(24000);
    expect(G.wave).toBeGreaterThan(5);
    expect(G.hero.level).toBeGreaterThan(5);
  },
  90000,
);
