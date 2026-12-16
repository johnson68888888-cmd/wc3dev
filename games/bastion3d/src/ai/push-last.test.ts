// The last stand (ai/push.ts): after the last wave, with the King down and no wall breached, a strong army marches
// on the nearest nest or hive it scouted, by night too, and the hero marches with it; a weak army, or one still
// facing the King, stays home.
import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { HORDE } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { UDEF } from '../data/units.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { heroUnit } from '../heroes/hero.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { soldierPower } from '../units/power.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { Z } from '../zombies/zombies.ts';
import { squadThink } from './army.ts';
import type { ArmyState } from './army-state.ts';
import { playerDeputy } from './control-state.ts';
import { HORDE_F } from './horde-state.ts';
import { pushPlan } from './push.ts';

function lastNight(strong: boolean, hero = false): ArmyState {
  newGame(HORDE.fullFrom, 3);
  Z.n = 0;
  G.nextWave = 1e9;
  for (const s of SOL) s.alive = false;
  if (hero) {
    const altar = placeBuilding('altar', CAMP.x + 6, CAMP.z, true);
    expect(command({ t: 'train', id: altar.id, unit: HEROES[HERO_KINDS[0]].unit })).toBe('');
    expect(runSim(120, () => !!heroUnit())).toBe(true);
  }
  expect(command({ t: 'deputy', on: true, level: 4 })).toBe('');
  const a = playerDeputy().army;
  if (!a) throw Error('missing army');
  const n = strong ? Math.ceil(ARMY.push.power / soldierPower(uSpawn('ranger', CAMP.x, CAMP.z + 6))) + 4 : 2;
  G.popCap[HUMAN] += n * UDEF.ranger.pop;
  for (let i = 1; i < n; i++) uSpawn('ranger', CAMP.x, CAMP.z + 6);
  for (const b of BLD) if (b.alive && b.f === HORDE_F) b.seen = true;
  G.finalSpawned = true;
  G.bossDead = true;
  G.night = true;
  // one more queued zombie keeps the waves rule from ending the game while the army marches
  G.spawnQ.push({ side: 0, type: 0, t: 1e9, elite: 0, wave: G.rules.waves });
  return a;
}
const far = (i: number): number => (BLD[i].x - CAMP.x) ** 2 + (BLD[i].z - CAMP.z) ** 2;

test('after the last wave with the King down a strong army marches by night on the nearest scouted horde lair', () => {
  const a = lastNight(true);
  pushPlan(a);
  expect(a.push).toBe(true);
  const lairs = BLD.map((_, i) => i).filter((i) => BLD[i].alive && BLD[i].f === HORDE_F && BLD[i].def.terr > 0);
  expect(Math.min(...lairs.map(far))).toBe(far(a.nest));
  for (let q = 0; q <= ARMY.sortie; q++) squadThink(a, q);
  const target = BLD[a.nest];
  const out = SOL.filter((s) => s.alive && s.order.kind === 'attack' && s.order.x === target.x);
  expect(out.length).toBeGreaterThan(0);
});

test('the last stand waits for the King and for a strong army, and goes only to lairs it scouted', () => {
  const a = lastNight(true);
  G.bossDead = false;
  pushPlan(a);
  expect(a.push).toBe(false);
  G.bossDead = true;
  for (const b of BLD) if (b.f === HORDE_F) b.seen = false;
  pushPlan(a);
  expect(a.push).toBe(false);
  const weak = lastNight(false);
  pushPlan(weak);
  expect(weak.push).toBe(false);
});

test('in the last stand the hero marches with the army on its lair', () => {
  const a = lastNight(true, true);
  const h = heroUnit();
  if (!h) throw Error('missing hero');
  expect(runSim(3, () => a.push)).toBe(true);
  const b = BLD[a.nest];
  const d0 = Math.hypot(h.x - b.x, h.z - b.z);
  runSim(15);
  expect(h.alive).toBe(true);
  expect(Math.hypot(h.x - b.x, h.z - b.z)).toBeLessThan(d0 - 20);
});
