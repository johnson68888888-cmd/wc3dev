// The arcane court in the player's pay: who sells whom, how many may serve, and that a hired mage fights, changes form,
// dies and is saved like any soldier.
import { beforeEach, describe, expect, test } from 'vitest';
import { type Building, placeBuilding } from '../buildings/buildings.ts';
import { trainingList } from '../buildings/train.ts';
import { ARCHMAGES, COURT_RANKS } from '../data/arcane.ts';
import { ARCANE_PACT, ARCANE_TROOPS } from '../data/arcane-hires.ts';
import { ARCANE_KEY, ARCANE_LORD, guardOfMage } from '../data/arcane-wild.ts';
import { MAP_PRESETS } from '../data/map-presets.ts';
import type { UnitKey } from '../data/units.ts';
import { ZTYPE } from '../data/zombies.ts';
import { freeNearFp, runSim } from '../dev/test-fixtures.ts';
import { loadGame, saveGame } from '../save/save.ts';
import { stateHash } from '../save/state-hash.ts';
import { LAYER } from '../scenario/layer-gen.ts';
import { command } from '../sim/commands.ts';
import { HUMAN } from '../sim/faction.ts';
import { newGame } from '../sim/game.ts';
import { G, wallet } from '../sim/game-state.ts';
import { SOL, type Soldier, uDamage, uSpawn } from '../units/units.ts';
import { foundBaseAt } from '../world/found-base.ts';
import { CAMP } from '../world/grid.ts';
import { Z, zIndex, zRowOf, zSpawn } from '../zombies/zombies.ts';
import { mageOf } from './house.ts';
import { MAGES } from './roster.ts';

beforeEach(() => {
  newGame(1, 1, { ...MAP_PRESETS.find((p) => p.id === 'mist_highlands')?.map, fog: 'off' } as never);
  foundBaseAt(CAMP.x, CAMP.z, false);
  zIndex();
  wallet(HUMAN).gold = wallet(HUMAN).wood = 9000;
  G.popCap[HUMAN] = 199;
});
const hall = (key: 'mercenaryCamp' | 'lordAltar'): Building =>
  placeBuilding(key, ...freeNearFp(key, CAMP.x + 9, CAMP.z), true);
const order = (b: Building, unit: UnitKey): string => command({ t: 'train', id: b.id, unit });
const hire = (key: UnitKey): Soldier => uSpawn(key, CAMP.x - 12, CAMP.z + 8, HUMAN);
/** A zombie that stands still and lasts, `dz` metres before `s`. */
function dummy(s: Soldier, dz: number): number {
  const i = zSpawn(ZTYPE.fat, s.x, s.z + dz);
  Z.hp[i] = Z.mhp[i] = 1e5;
  Z.stun[i] = 90;
  zIndex();
  return Z.id[i];
}

test('the college sells the six ranks while it is held', () => {
  const b = hall('mercenaryCamp');
  const k = LAYER.doc?.sites.findIndex((s) => s.appearance === 'arcane-college') ?? -1;
  expect(trainingList(b)).toEqual([]);
  G.scn.own[k] = 1;
  G.scn.mercenaries = true;
  expect(trainingList(b)).toEqual(ARCANE_TROOPS);
  expect(order(b, 'rune-guard')).toBe('');
  G.scn.own[k] = 0;
  expect(order(b, 'rune-guard')).toBe('cantTrain');
});

test.each([...COURT_RANKS, ...ARCHMAGES].filter((id) => id !== 'U06'))('hired %s wounds its foe', (id) => {
  const s = hire(ARCANE_KEY[guardOfMage(id)]);
  const foe = dummy(s, -3);
  runSim(10);
  expect(mageOf(s)?.id).toBe(id);
  expect(Z.hp[zRowOf(foe, -1)]).toBeLessThan(1e5 - 50);
  expect(s.alive).toBe(true);
});

test('the sister heals the wounded man beside her', () => {
  const s = hire('dawn-sister');
  const man = uSpawn('guardsman', s.x + 2, s.z, HUMAN);
  man.hp = 60;
  runSim(8);
  expect(man.hp).toBeGreaterThan(120);
});

describe('the hired master', () => {
  test('changes twice with one life, counts as one, and is forgotten after her fall', () => {
    const s = hire(ARCANE_LORD);
    runSim(0.5);
    for (const form of ['arcane-goddess', 'arcane-empress']) {
      uDamage(s, 1e7, 'magic');
      expect(s.alive).toBe(true);
      const { hp } = s;
      uDamage(s, 1e7, 'magic');
      expect(s.hp).toBe(hp);
      runSim(14);
      expect(s.def.key).toBe(form);
      expect(s.hp).toBeLessThan(s.def.hp * 0.8);
    }
    const m = mageOf(s);
    uDamage(s, 1e7, 'magic');
    expect(s.alive).toBe(false);
    runSim(16);
    expect(MAGES).not.toContain(m);
  });
  test('the altar sells her once she has fallen, one at a time', () => {
    const b = hall('lordAltar');
    expect(trainingList(b)).not.toContain(ARCANE_LORD);
    hire('arcane-empress');
    expect(ARCANE_PACT).toContain(ARCANE_LORD);
  });
});

test('a fight of hired mages goes on after a load as it would have', () => {
  for (const [k, key] of [ARCANE_LORD, 'time-weaver', 'star-archon', 'frost-saint', 'dawn-sister'].entries())
    uSpawn(key as UnitKey, CAMP.x + k * 3 - 6, CAMP.z + 13, HUMAN);
  for (let k = 0; k < 14; k++) zSpawn(ZTYPE.fat, CAMP.x + (k % 4) * 1.2, CAMP.z + 20 + k * 0.4);
  zIndex();
  runSim(5.3);
  expect(SOL.some((s) => mageOf(s))).toBe(true);
  const save = structuredClone(saveGame());
  runSim(5);
  const hash = stateHash();
  loadGame(save);
  runSim(5);
  expect(stateHash()).toBe(hash);
});
