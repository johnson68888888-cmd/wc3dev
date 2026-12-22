// Endless play (ai/push.ts): past Hell's own waves a field army storms the hive and stays out until spent.
import { expect, test } from 'vitest';
import { BLD } from '../buildings/buildings.ts';
import { ARMY } from '../data/army.ts';
import { BDEF } from '../data/buildings.ts';
import { HELL } from '../data/game.ts';
import { DEFAULT_MAP } from '../data/map.ts';
import { DEFAULT_RULES } from '../data/rules.ts';
import { UDEF } from '../data/units.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { soldierPower } from '../units/power.ts';
import { SOL, type Soldier, uSpawn } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { squadThink } from './army.ts';
import { playerDeputy } from './control-state.ts';
import { HORDE_F } from './horde-state.ts';
import { pushPlan } from './push.ts';

function siege(endless: boolean) {
  newGame(HELL.v, 3, DEFAULT_MAP, endless ? { ...DEFAULT_RULES, endless } : DEFAULT_RULES);
  G.nextWave = 1e9;
  G.wave = HELL.waves;
  expect(command({ t: 'deputy', on: true, level: 4 })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('missing army');
  const n = Math.ceil(ARMY.storm.power / soldierPower(uSpawn('ranger', CAMP.x, CAMP.z + 6))) + 12;
  G.popCap[HUMAN] += n * UDEF.ranger.pop;
  for (let i = 1; i < n; i++) uSpawn('ranger', CAMP.x, CAMP.z + 6);
  const hive = BLD.findIndex((b) => b.f === HORDE_F && b.def.key === 'hive');
  return { a, hive };
}

test('the army storms the hive by day once strong, and stays out past dusk', () => {
  const { a, hive } = siege(true);
  G.wave = HELL.waves - 1;
  pushPlan(a);
  expect(a.nest).not.toBe(hive);
  G.wave = HELL.waves;
  pushPlan(a);
  expect(a).toMatchObject({ push: true, nest: hive });
  G.night = true;
  G.nextWave = G.time;
  pushPlan(a);
  expect(a).toMatchObject({ push: true, nest: hive });
  for (let q = 0; q <= ARMY.sortie; q++) squadThink(a, q);
  const near = (s: Soldier) => Math.hypot(s.order.x - BLD[hive].x, s.order.z - BLD[hive].z) < BDEF.hive.w;
  expect(SOL.filter((s) => s.order.kind === 'attack' && near(s)).length).toBeGreaterThan(ARMY.sortie);
});

test('a spent army ends the storm, a wounded one never leaves, and a game with a last wave never starts one', () => {
  const { a } = siege(true);
  const hurt = SOL.filter((_, i) => i % 4);
  for (const s of hurt) s.hp = s.def.hp * ARMY.wound * 0.9;
  pushPlan(a);
  expect(a.siege.storm).toBe(false);
  for (const s of hurt) s.hp = s.def.hp;
  pushPlan(a);
  expect(a.siege.storm).toBe(true);
  for (const s of SOL.slice(2)) s.alive = false;
  pushPlan(a);
  expect(a.siege.storm).toBe(false);
  const plain = siege(false);
  pushPlan(plain.a);
  expect(plain.a.siege.storm).toBe(false);
});
