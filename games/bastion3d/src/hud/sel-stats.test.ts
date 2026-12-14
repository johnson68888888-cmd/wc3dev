// Selection stat columns: the crit row shows the multiplier the shot roll uses (boons and hero skills included); the
// garrison tip promises range and attack only where the building has a weapon of its own.
import { expect, test } from 'vitest';
import { placeBuilding } from '../buildings/buildings.ts';
import { BOON_VAL } from '../data/boons.ts';
import { GARRISON, UDEF } from '../data/units.ts';
import { findSpot, freshGame } from '../dev/test-fixtures.ts';
import { G } from '../sim/game-state.ts';
import { critChance, critMulOf } from '../units/combat-stats.ts';
import { uSpawn } from '../units/units.ts';
import { garrisonLines, soldierCombat } from './sel-stats.ts';

const critTip = (key: 'sniper'): string => {
  const s = uSpawn(key, 30, 30);
  const crit = critChance(s.def, s);
  const row = soldierCombat(s.def, UDEF[key], 0, 'stop', crit, critMulOf(s, crit)).rows.find((r) => r.label === '暴击');
  return row?.tip?.().join('') ?? '';
};

test('the crit tip names the rolled multiplier: the critFeast boon raises it', () => {
  freshGame();
  const base = UDEF.sniper.critMul ?? 0;
  expect(critTip('sniper')).toBe(`暴击造成 ${base} 倍伤害`);
  G.boons = { ...G.boons, critFeast: 1 };
  expect(critTip('sniper')).toBe(`暴击造成 ${+(base + BOON_VAL.critFeast.critMul).toFixed(2)} 倍伤害`);
});

test('the garrison tip names range and attack only where the building has its own weapon', () => {
  freshGame();
  const tower = placeBuilding('tower', ...findSpot('tower'), true);
  const look = placeBuilding('lookout', ...findSpot('lookout'), true);
  expect(garrisonLines(tower)[0]).toContain(`射程 +${GARRISON.range}`);
  expect(garrisonLines(look)[0]).not.toContain('射程');
  expect(garrisonLines(look)[0]).toContain(`受到伤害 -${Math.round(GARRISON.armor * 100)}%`);
  expect(garrisonLines(look)[1]).toContain(`射程 +${GARRISON.shotRange}`);
});
