// Test scouting, marching, guard release and withdrawal after the final boss falls.

import { expect, test } from 'vitest';
import { BLD, placeBuilding } from '../buildings/buildings.ts';
import { HORDE } from '../data/ai.ts';
import { ARMY } from '../data/army.ts';
import { HERO_KINDS, HEROES } from '../data/hero.ts';
import { UDEF } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { runSim } from '../dev/test-fixtures.ts';
import { heroUnit } from '../heroes/hero.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G } from '../sim/game-state.ts';
import { soldierPower } from '../units/power.ts';
import { SOL, uSpawn } from '../units/units.ts';
import { CAMP } from '../world/grid.ts';
import { vVisible } from '../world/vision.ts';
import { Z, zSpawn } from '../zombies/zombies.ts';
import { squadThink } from './army.ts';
import type { ArmyState } from './army-state.ts';
import { heroPilot, playerDeputy } from './control-state.ts';
import { HORDE_F } from './horde-state.ts';
import { pushPlan } from './push.ts';

function lastNight(strong: boolean, hero = false, size?: number): ArmyState {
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
  const first = uSpawn('ranger', CAMP.x, CAMP.z + 6);
  const n = size ?? (strong ? Math.ceil(ARMY.push.power / soldierPower(first)) + 4 : 2);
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

test('thirteen soldiers recall from a guarded nest after a minute without five percent damage', () => {
  const a = lastNight(true, false, 13);
  squadThink(a, ARMY.sortie);
  const b = BLD[a.nest];
  expect(b.def.key).toBe('nest');
  placeBuilding('spike', b.x + 6, b.z, true);
  zSpawn(ZTYPE.fat, b.x - 5, b.z);
  const force = SOL.filter((s) => s.alive);
  expect(force).toHaveLength(13);
  for (const s of force) {
    s.x = b.x - 10;
    s.z = b.z;
  }
  const start = G.time;
  expect(a.siege.hp).toBe(-1);
  b.hp -= b.mhp * 0.04;
  G.time = start + 59;
  squadThink(a, ARMY.sortie);
  expect(a.push).toBe(true);
  expect(a.siege.release).toBe(true);
  G.time = start + 60;
  for (let q = ARMY.sortie; q >= 0; q--) squadThink(a, q);
  expect(a.nest).toBe(-1);
  expect(a.push).toBe(false);
  expect(force.every((s) => s.order.kind === 'move')).toBe(true);
  G.time++;
  squadThink(a, ARMY.sortie);
  expect(a.push).toBe(false);
});

test('a hero below half health leaves the siege before the ordinary retreat threshold', () => {
  const a = lastNight(true, true);
  expect(runSim(3, () => a.push)).toBe(true);
  const h = heroUnit();
  if (!h) throw Error('missing hero');
  const b = BLD[a.nest];
  h.x = b.x - 8;
  h.z = b.z;
  h.hp = h.def.hp * 0.46;
  expect(runSim(2, () => heroPilot().retreat)).toBe(true);
  expect(h.order.kind).toBe('move');
});

test('five percent damage earns a fresh observation window that survives a checkpoint', () => {
  const a = lastNight(true);
  // Both observations need live vision to compare hit points.
  vVisible.fill(1);
  squadThink(a, ARMY.sortie);
  const b = BLD[a.nest];
  b.hp -= b.mhp * ARMY.siege.progress;
  G.time += ARMY.siege.window;
  squadThink(a, ARMY.sortie);
  expect(a.push).toBe(true);
  expect(a.siege.since).toBe(G.time);
  const save = saveGame();
  const mid = stateHash();
  a.siege.since++;
  expect(stateHash()).not.toBe(mid);
  loadGame(save);
  const restored = playerDeputy().army;
  if (!restored) throw Error('missing army');
  expect(restored.siege.since).toBe(G.time);
  G.time += ARMY.siege.window;
  squadThink(restored, ARMY.sortie);
  expect(restored.push).toBe(false);
});

test('under pressure the commander never counts the home guard as expedition power', () => {
  const a = lastNight(true, false, 13);
  a.sides[0].pressure = 10;
  squadThink(a, ARMY.sortie);
  expect(a.push).toBe(false);
  a.sides[0].pressure = 0;
  squadThink(a, ARMY.sortie);
  expect(a.push).toBe(true);
});

test('L4 last stand recalls a stalled column and can march again after regrouping', () => {
  const a = lastNight(true, false, 13);
  expect(runSim(5, () => a.push && a.nest >= 0)).toBe(true);
  const b = BLD[a.nest];
  // A fortified target cannot lose five percent in one window. No player commands or clock jumps.
  b.mhp *= 1000;
  b.hp = b.mhp;
  const start = G.time;
  const until = () => a.siege.until > G.time;
  expect(runSim(ARMY.siege.window + 5, until)).toBe(true);
  expect(a.push).toBe(false);
  expect(a.nest).toBe(-1);
  expect(G.time - start).toBeLessThanOrEqual(ARMY.siege.window + 5);
  const deadline = a.siege.until;
  expect(runSim(ARMY.siege.regroup - 1, () => a.push)).toBe(false);
  expect(runSim(10, () => a.push && a.nest >= 0)).toBe(true);
  expect(G.time).toBeGreaterThanOrEqual(deadline);
}, 30000);
