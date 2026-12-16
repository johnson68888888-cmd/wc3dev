// A push: by day a massed army (rich city or near-full population) marches in force, each squad's home guard stays.
import { expect, test } from 'vitest';
import { ARMY } from '../data/army.ts';
import { UDEF } from '../data/units.ts';
import { freshGame } from '../dev/test-fixtures.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { G } from '../sim/game-state.ts';
import { soldierPower } from '../units/power.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { squadThink } from './army.ts';
import type { ArmyState } from './army-state.ts';
import { playerDeputy } from './control-state.ts';
import { massed, pushPlan } from './push.ts';

function army(rich: boolean): ArmyState {
  freshGame(true);
  expect(command({ t: 'deputy', on: true, level: 4 })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('missing army');
  const n = Math.ceil(ARMY.push.power / soldierPower(uSpawn('ranger', 0, 6))) + 4;
  G.popCap[HUMAN] += n * UDEF.ranger.pop;
  for (let i = 1; i < n; i++) uSpawn('ranger', 0, 6);
  a.city.gold = rich ? ARMY.rich.gold : 0;
  return a;
}

test('a rich city with a strong army marches on a camp it outguns; a poor thin one stays home', () => {
  const a = army(true);
  expect(massed()).toBeGreaterThanOrEqual(ARMY.push.power);
  pushPlan(a);
  expect(a.push).toBe(true);
  expect(G.camps[a.camp]?.left).toBeGreaterThan(0);
  a.city.gold = 0;
  a.camp = -1;
  pushPlan(a);
  expect(a.push).toBe(false);
});

test('in a push each squad keeps its home guard and the rest march out', () => {
  const a = army(true);
  pushPlan(a);
  const camp = G.camps[a.camp];
  for (let q = 0; q <= ARMY.sortie; q++) squadThink(a, q);
  for (let q = 0; q < ARMY.sortie; q++) {
    const mine = SOL.filter((s, i) => s.alive && a.squad[i] === q);
    const out = mine.filter((s) => s.order.kind === 'attack' && s.order.x === camp.x && s.order.z === camp.z);
    expect(out.length).toBe(Math.max(0, mine.length - ARMY.garrison));
  }
});
