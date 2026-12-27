// A cached animation interval must track the soldier's actual haste on each step.
import { expect, test } from 'vitest';
import { FURNACE } from '../data/caldera.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { setUnitBoost } from '../units/army-boost.ts';
import { solIndex } from '../units/soldier-grid.ts';
import { soldierRate } from '../units/stat-mods.ts';
import { uSpawn } from '../units/units.ts';
import { hirePhase } from './hire-clock.ts';

test('poses interpolate within a step, refresh after a boost and lose a departed bearer', () => {
  freshGame(true);
  const s = uSpawn('sniper', 0, 0);
  const bearer = uSpawn('ranger', 2, 0);
  solIndex();
  const phase = (lag: number) => FURNACE.contact + (s.shotT - lag) / soldierRate(s);
  s.shotT = 0.23;
  expect(hirePhase(s, 0.04)).toBe(phase(0.04));
  expect(hirePhase(s, 0.01)).toBe(phase(0.01));
  const idle = phase(0);
  setUnitBoost('ranger', { auraRadius: 6, auraHaste: 0.2 });
  expect(hirePhase(s, 0)).toBeGreaterThan(idle);
  expect(hirePhase(s, 0)).toBe(phase(0));
  bearer.x = 8;
  G.step++;
  expect(hirePhase(s, 0)).toBe(idle);
  s.shotT = 20;
  s.cd = 0.01;
  expect(hirePhase(s, 0)).toBe(FURNACE.contact - s.cd / soldierRate(s));
});
